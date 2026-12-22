/**
 * Server-side Coming Soon / Launch Mode configuration.
 *
 * Evaluated at request time from process.env.COMING_SOON_MODE (never NEXT_PUBLIC_*).
 * Safe fail-closed default: any missing, empty, or invalid value keeps Coming Soon
 * enabled so an unfinished site is never accidentally exposed.
 * Only an explicit case-insensitive "false" disables Coming Soon mode.
 */
export function isComingSoonEnabled() {
  const raw = process.env.COMING_SOON_MODE;
  if (typeof raw !== "string") return true;
  return raw.trim().toLowerCase() !== "false";
}

/**
 * Explicitly justified API endpoints that must remain operational even while
 * Coming Soon mode is active:
 * - /api/webhooks/razorpay: HMAC-SHA256 signature-verified payment webhook
 * - /api/cron/trainer-compliance: CRON_SECRET bearer-protected compliance job
 */
const COMING_SOON_ALLOWED_API_PREFIXES = [
  "/api/webhooks/razorpay",
  "/api/cron/trainer-compliance",
];

export function isComingSoonApiAllowed(pathname) {
  if (!pathname || !pathname.startsWith("/api/")) return false;
  return COMING_SOON_ALLOWED_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
