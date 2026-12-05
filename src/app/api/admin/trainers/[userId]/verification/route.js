import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import {
  getTrainerProfile,
  reviewTrainerVerification,
  sanitizeTrainerProfileForRole,
  TrainerProfileRuleError,
} from "@/lib/models/trainerProfile";

export async function GET(_request, { params }) {
  const authResult = await requireRole(["admin"]);
  if (authResult.error) return authResult.error;

  const { userId } = await params;
  const profile = await getTrainerProfile(userId);
  if (!profile) {
    return NextResponse.json({ error: "Trainer profile not found." }, { status: 404 });
  }

  return NextResponse.json({ profile: sanitizeTrainerProfileForRole(profile, "admin") });
}

export async function PATCH(request, { params }) {
  const authResult = await requireRole(["admin"]);
  if (authResult.error) return authResult.error;

  try {
    const { userId } = await params;
    const body = await request.json();

    const updated = await reviewTrainerVerification(userId, {
      target: body?.target,
      decision: body?.decision,
      reason: body?.reason || "",
      mismatch: Boolean(body?.mismatch),
      admin: {
        id: authResult.user.id,
        name: authResult.user.name || "Admin",
        role: authResult.user.role,
      },
    });

    return NextResponse.json({
      ok: true,
      profile: sanitizeTrainerProfileForRole(updated, "admin"),
    });
  } catch (err) {
    if (err instanceof TrainerProfileRuleError) {
      const status = err.code === "NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("PATCH /api/admin/trainers/[userId]/verification error:", err);
    return NextResponse.json({ error: "Failed to review verification." }, { status: 500 });
  }
}
