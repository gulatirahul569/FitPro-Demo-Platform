// Pure rate limiting rules (no database inside).

export function normalizeIp(raw) {
  const value = String(raw || "").split(",")[0].trim();
  if (!value) return "unknown";
  return value.slice(0, 64);
}

export function buildRateLimitKeys({ scope, ip, email, token }) {
  const keys = [];
  const cleanScope = String(scope || "public").replace(/[^a-z0-9:_-]/gi, "");
  const cleanIp = normalizeIp(ip);
  keys.push({ kind: "ip", key: `${cleanScope}:ip:${cleanIp}` });

  if (email) {
    const cleanEmail = String(email).trim().toLowerCase().slice(0, 150);
    if (cleanEmail) keys.push({ kind: "email", key: `${cleanScope}:email:${cleanEmail}` });
  }

  if (token) {
    const cleanToken = String(token).trim().slice(0, 64);
    if (cleanToken) keys.push({ kind: "token", key: `${cleanScope}:token:${cleanToken}` });
  }

  return keys;
}

/**
 * Evaluates a counter document against the current window.
 */
export function evaluateRateLimit({ count = 0, expiresAt = null, max = 10, windowMs = 15 * 60 * 1000, now = new Date() }) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const expMs = expiresAt ? new Date(expiresAt).getTime() : 0;
  const active = expMs > nowMs;
  const currentCount = active ? Number(count) || 0 : 0;

  if (currentCount >= max) {
    const retryAfterSeconds = Math.max(1, Math.ceil((expMs - nowMs) / 1000));
    return {
      allowed: false,
      count: currentCount,
      remaining: 0,
      resetAt: new Date(expMs),
      retryAfterSeconds,
    };
  }

  const nextCount = currentCount + 1;
  const nextReset = active ? new Date(expMs) : new Date(nowMs + windowMs);
  return {
    allowed: true,
    count: nextCount,
    remaining: Math.max(0, max - nextCount),
    resetAt: nextReset,
    retryAfterSeconds: 0,
    isNewWindow: !active,
  };
}

// Rate limit configurations for specific endpoints
export const RATE_LIMIT_CONFIG = {
  "demo-request": { max: 12, windowMs: 15 * 60 * 1000 },
  "login": { max: 5, windowMs: 15 * 60 * 1000 },
  "register": { max: 3, windowMs: 60 * 60 * 1000 },
};

export function getRateLimitConfig(scope) {
  return RATE_LIMIT_CONFIG[scope] || { max: 10, windowMs: 15 * 60 * 1000 };
}
