import { NextResponse } from "next/server";
import { verifyTrainerApplicationEmail } from "@/lib/models/trainerApplication";
import { consumeRateLimit, getClientIp } from "@/lib/models/rateLimit";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = String(searchParams.get("token") || "").trim();
    const ip = getClientIp(request);

    const rl = await consumeRateLimit({
      scope: "trainer-verify",
      ip,
      token: token.slice(0, 16),
      max: 20,
      windowMs: 15 * 60 * 1000,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please wait a bit." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds || 60) },
        }
      );
    }

    const result = await verifyTrainerApplicationEmail(token);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    return NextResponse.json({
      ok: true,
      applicationId: result.application.applicationId,
      name: result.application.name,
      email: result.application.email,
    });
  } catch (err) {
    console.error("GET /api/trainer-application/verify error:", err);
    return NextResponse.json({ error: "Failed to verify email." }, { status: 500 });
  }
}
