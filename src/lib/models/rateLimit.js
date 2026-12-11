import { getDb } from "@/lib/db";
import { buildRateLimitKeys, evaluateRateLimit, normalizeIp } from "@/lib/rateLimitRules";

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("rateLimits");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ key: 1 }, { unique: true });
      await col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    } catch (error) {
      console.error("Rate limit index creation failed:", error);
    }
  }

  return col;
}

export function getClientIp(request) {
  const forwarded = request?.headers?.get?.("x-forwarded-for");
  if (forwarded) return normalizeIp(forwarded);
  const realIp = request?.headers?.get?.("x-real-ip");
  return normalizeIp(realIp || "unknown");
}

async function bumpBucket(col, key, { max, windowMs, now }) {
  const existing = await col.findOne({ key });
  const verdict = evaluateRateLimit({
    count: existing?.count || 0,
    expiresAt: existing?.expiresAt || null,
    max,
    windowMs,
    now,
  });

  if (!verdict.allowed) {
    return verdict;
  }

  if (verdict.isNewWindow) {
    if (!existing) {
      try {
        await col.insertOne({
          key,
          count: 1,
          expiresAt: verdict.resetAt,
          updatedAt: now,
        });
        return verdict;
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }
    } else {
      const resetWinner = await col.findOneAndUpdate(
        { key, expiresAt: { $lte: now } },
        {
          $set: {
            count: 1,
            expiresAt: verdict.resetAt,
            updatedAt: now,
          },
        },
        { returnDocument: "after" }
      );
      if (resetWinner) return verdict;
    }
  }

  {
    const updated = await col.findOneAndUpdate(
      { key, count: { $lt: max } },
      {
        $inc: { count: 1 },
        $set: { updatedAt: now },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return {
        allowed: false,
        count: max,
        remaining: 0,
        resetAt: verdict.resetAt,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((new Date(verdict.resetAt).getTime() - now.getTime()) / 1000)
        ),
      };
    }
  }

  return verdict;
}

/**
 * Consumes one request against per-IP and per-email/token buckets.
 * Fails closed when any applicable bucket is exhausted.
 */
export async function consumeRateLimit({
  scope,
  ip,
  email = "",
  token = "",
  max = 10,
  windowMs = 15 * 60 * 1000,
  now = new Date(),
}) {
  const col = await getCol();
  const keys = buildRateLimitKeys({ scope, ip, email, token });

  let minRemaining = max;
  for (const { key } of keys) {
    const res = await bumpBucket(col, key, { max, windowMs, now });
    if (!res.allowed) {
      return res;
    }
    minRemaining = Math.min(minRemaining, res.remaining);
  }

  return {
    allowed: true,
    remaining: minRemaining,
    retryAfterSeconds: 0,
  };
}
