import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { FEATURES } from "@/lib/features";
import { createEmailToken, consumeEmailToken } from "@/lib/models/emailVerification";
import { consumeRateLimit, getClientIp } from "@/lib/models/rateLimit";
import { sendEmail } from "@/lib/notifications";
import { getAppBaseUrl } from "@/lib/appUrl";

export const runtime = "nodejs";

const fail = (error, status) => NextResponse.json({ error }, { status });

export async function POST(request) {
  if (!FEATURES.customerPackagePage) return fail("Not available.", 404);

  const user = (await auth())?.user;
  if (!user?.id) return fail("Please sign in.", 401);
  if (user.role !== "user") return fail("Forbidden", 403);
  // Google sessions are already verified. Blocking them here also stops a Google user
  // from confirming a link that someone else requested with a password on their email.
  if (user.provider === "google") return fail("Your email is already verified.", 400);

  const rl = await consumeRateLimit({
    scope: "verify-email",
    ip: getClientIp(request),
    email: user.email,
    max: 5,
  });
  if (!rl.allowed) return fail("Too many attempts. Please try again later.", 429);

  const { token } = await request.json().catch(() => ({}));

  if (token) {
    const ok = await consumeEmailToken(user.id, token);
    return ok ? NextResponse.json({ ok: true }) : fail("This link is invalid or has expired.", 400);
  }

  const raw = await createEmailToken(user.id);
  const sent = await sendEmail({
    to: user.email,
    subject: "Confirm your email",
    lines: [
      "Open this link in the browser where you are signed in (valid for 1 hour):",
      `${getAppBaseUrl(request)}/user/package?verify=${raw}`,
      "If you did not ask for this, do not open the link.",
    ],
  });

  return sent ? NextResponse.json({ ok: true }) : fail("Could not send the email. Please sign in with Google.", 503);
}
