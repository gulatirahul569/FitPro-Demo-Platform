import { NextResponse } from "next/server";
import {
  consumeSetPasswordToken,
  validateSetPasswordToken,
} from "@/lib/models/trainerApplication";
import { consumeRateLimit, getClientIp } from "@/lib/models/rateLimit";
import { StageRuleError } from "@/lib/trainerStageRules";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = String(searchParams.get("token") || "").trim();
    const ip = getClientIp(request);

    const rl = await consumeRateLimit({
      scope: "set-password-check",
      ip,
      token: token.slice(0, 16),
      max: 20,
      windowMs: 15 * 60 * 1000,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        { valid: false, error: "Too many attempts. Please wait and try again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds || 60) } }
      );
    }

    const result = await validateSetPasswordToken(token);
    if (!result.valid) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({ valid: true, email: result.email, name: result.name });
  } catch (err) {
    console.error("GET /api/auth/set-password error:", err);
    return NextResponse.json({ valid: false, error: "Failed to check link." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const token = String(body?.token || "").trim();
    const password = String(body?.password || "");
    const confirmPassword = body?.confirmPassword;
    const ip = getClientIp(request);

    const rl = await consumeRateLimit({
      scope: "set-password",
      ip,
      token: token.slice(0, 16),
      max: 10,
      windowMs: 15 * 60 * 1000,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds || 60) } }
      );
    }

    if (confirmPassword !== undefined && password !== String(confirmPassword)) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const result = await consumeSetPasswordToken(token, password);
    return NextResponse.json({ ok: true, email: result.email });
  } catch (err) {
    if (err instanceof StageRuleError) {
      const status = err.code === "EXPIRED_TOKEN" ? 410 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("POST /api/auth/set-password error:", err);
    return NextResponse.json({ error: "Failed to set password." }, { status: 500 });
  }
}
