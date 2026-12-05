import test from "node:test";
import assert from "node:assert/strict";
import { normalizeIp, buildRateLimitKeys, evaluateRateLimit } from "../rateLimitRules.js";

test("normalizeIp extracts first forwarded IP and falls back cleanly", () => {
  assert.equal(normalizeIp("203.0.113.5, 10.0.0.1"), "203.0.113.5");
  assert.equal(normalizeIp(""), "unknown");
});

test("buildRateLimitKeys builds IP, normalized email, and token buckets", () => {
  const keys = buildRateLimitKeys({
    scope: "trainer-apply",
    ip: "1.2.3.4",
    email: " Test@Example.com ",
    token: "tok123",
  });
  assert.deepEqual(
    keys.map((k) => k.key),
    ["trainer-apply:ip:1.2.3.4", "trainer-apply:email:test@example.com", "trainer-apply:token:tok123"]
  );
});

test("evaluateRateLimit opens new window, increments within limit, and blocks once exhausted", () => {
  const now = new Date("2026-12-03T10:00:00Z");
  const windowMs = 60_000;

  const first = evaluateRateLimit({ count: 0, expiresAt: null, max: 3, windowMs, now });
  assert.equal(first.allowed, true);
  assert.equal(first.count, 1);
  assert.equal(first.remaining, 2);
  assert.equal(first.isNewWindow, true);

  const second = evaluateRateLimit({ count: 2, expiresAt: first.resetAt, max: 3, windowMs, now });
  assert.equal(second.allowed, true);
  assert.equal(second.count, 3);
  assert.equal(second.remaining, 0);

  const blocked = evaluateRateLimit({ count: 3, expiresAt: first.resetAt, max: 3, windowMs, now: new Date("2026-12-03T10:00:20Z") });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 40);

  const afterExpiry = evaluateRateLimit({ count: 3, expiresAt: first.resetAt, max: 3, windowMs, now: new Date("2026-12-03T10:01:05Z") });
  assert.equal(afterExpiry.allowed, true);
  assert.equal(afterExpiry.count, 1);
  assert.equal(afterExpiry.isNewWindow, true);
});
