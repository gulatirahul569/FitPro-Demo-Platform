/**
 * Optional Cloudflare Turnstile verification.
 * Skipped automatically when TURNSTILE_SECRET_KEY is not configured.
 */
export async function verifyTurnstileIfConfigured({ token, ip }) {
  const secret = String(process.env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) {
    return { ok: true, skipped: true };
  }

  const responseToken = String(token || "").trim();
  if (!responseToken) {
    return { ok: false, error: "Please complete the human verification check." };
  }

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        response: responseToken,
        remoteip: ip || undefined,
      }),
    });

    if (!res.ok) {
      return { ok: false, error: "Verification service failed. Please try again." };
    }

    const data = await res.json();
    if (!data?.success) {
      return { ok: false, error: "Verification check failed. Please try again." };
    }

    return { ok: true, skipped: false };
  } catch (err) {
    console.error("Turnstile verification error:", err);
    return { ok: false, error: "Unable to verify security check. Please try again." };
  }
}
