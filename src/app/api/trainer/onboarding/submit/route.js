import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import {
  sanitizeTrainerProfileForRole,
  submitTrainerOnboarding,
  TrainerProfileRuleError,
} from "@/lib/models/trainerProfile";

export async function POST(request) {
  const authResult = await requireRole(["trainer"]);
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json().catch(() => ({}));
    const updated = await submitTrainerOnboarding(authResult.user.id, {
      consentAccepted: Boolean(body?.consentAccepted),
    });

    return NextResponse.json({
      ok: true,
      profile: sanitizeTrainerProfileForRole(updated, "trainer"),
    });
  } catch (err) {
    if (err instanceof TrainerProfileRuleError) {
      const status = err.code === "NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("POST /api/trainer/onboarding/submit error:", err);
    return NextResponse.json({ error: "Failed to submit onboarding." }, { status: 500 });
  }
}
