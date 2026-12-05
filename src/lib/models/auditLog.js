import { getDb } from "@/lib/db";

const SENSITIVE_KEY_RX =
  /(dob|aadhaar|sharecode|token|secret|password|lookupkey|privatekey|bloburl|blobpath)/i;

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("auditLogs");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ createdAt: -1 });
      await col.createIndex({ actorId: 1, createdAt: -1 });
      await col.createIndex({ targetType: 1, targetId: 1, createdAt: -1 });
      await col.createIndex({ action: 1, createdAt: -1 });
    } catch (error) {
      console.error("Audit log index creation failed:", error);
    }
  }

  return col;
}

export function sanitizeAuditMeta(meta) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return {};
  const clean = {};
  for (const [key, val] of Object.entries(meta)) {
    if (SENSITIVE_KEY_RX.test(key)) continue;
    if (val === undefined) continue;
    if (val && typeof val === "object" && !(val instanceof Date) && !Array.isArray(val)) {
      clean[key] = sanitizeAuditMeta(val);
    } else if (typeof val === "string") {
      clean[key] = val.slice(0, 300);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

/**
 * Records an admin or system audit entry. Never stores sensitive PII.
 * Never throws so audit failures do not crash read-only endpoints.
 */
export async function writeAuditLog({
  actor,
  action,
  targetType,
  targetId,
  reason = "",
  meta = {},
}) {
  try {
    const col = await getCol();
    const doc = {
      actorId: String(actor?.id || actor?.userId || "system"),
      actorRole: String(actor?.role || "system"),
      actorName: String(actor?.name || "").slice(0, 120),
      action: String(action || "unknown").slice(0, 80),
      targetType: String(targetType || "").slice(0, 60),
      targetId: String(targetId || "").slice(0, 120),
      reason: String(reason || "").trim().slice(0, 500),
      meta: sanitizeAuditMeta(meta),
      createdAt: new Date(),
    };
    await col.insertOne(doc);
    return plain(doc);
  } catch (error) {
    console.error("Audit log write failed:", error?.message || error);
    return null;
  }
}

export async function listAuditLogs({
  action = "",
  targetType = "",
  actorRole = "",
  q = "",
  page = 1,
  limit = 50,
} = {}) {
  const col = await getCol();
  const filter = {};

  if (action) filter.action = action;
  if (targetType) filter.targetType = targetType;
  if (actorRole) filter.actorRole = actorRole;

  const term = String(q || "").trim().slice(0, 60);
  if (term) {
    const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { action: rx },
      { targetId: rx },
      { actorName: rx },
      { reason: rx },
    ];
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const safePage = Math.max(1, Number(page) || 1);
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    col.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).toArray(),
    col.countDocuments(filter),
  ]);

  return {
    items: plain(items),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}
