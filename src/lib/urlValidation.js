/**
 * Validates that user-supplied media URLs use HTTPS (or safe site-relative paths when allowed).
 */
export function isSafeMediaUrl(value, { allowEmpty = true, allowRelative = false } = {}) {
  const str = String(value || "").trim();
  if (!str) return allowEmpty;
  if (allowRelative && str.startsWith("/") && !str.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(str);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
