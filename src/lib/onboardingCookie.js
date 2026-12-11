import { createHmac, timingSafeEqual } from "crypto";

function getSigningSecret() {
  const secret = process.env.AUTH_SECRET || process.env.CUSTOMER_KEY_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Missing AUTH_SECRET or CUSTOMER_KEY_SECRET for onboarding verification.");
  }
  return "dev-fallback-onboarding-key";
}

export function signOnboardingVerification(tokenHash, leadId, ttlMs = 30 * 60 * 1000) {
  const exp = Date.now() + ttlMs;
  const payload = `${tokenHash}.${leadId}.${exp}`;
  const sig = createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyOnboardingCookie(cookieValue, expectedTokenHash, expectedLeadId) {
  if (!cookieValue || typeof cookieValue !== "string") return false;
  const parts = cookieValue.split(".");
  if (parts.length !== 4) return false;
  const [tokenHash, leadId, expStr, sig] = parts;
  if (tokenHash !== expectedTokenHash || leadId !== expectedLeadId) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;

  const payload = `${tokenHash}.${leadId}.${expStr}`;
  const expectedSig = createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  if (sig.length !== expectedSig.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
}
