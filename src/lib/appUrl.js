export function getAppBaseUrl(request = null) {
  const configured = String(process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;

  if (request) {
    try {
      const proto = request.headers?.get?.("x-forwarded-proto") || "https";
      const host = request.headers?.get?.("x-forwarded-host") || request.headers?.get?.("host");
      if (host) return `${proto}://${host}`;
      if (request.url) return new URL(request.url).origin;
    } catch {
      // ignore
    }
  }

  return "http://localhost:3000";
}
