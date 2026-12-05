import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { inviteTrainerApplicant } from "@/lib/models/trainerApplication";
import { getAppBaseUrl } from "@/lib/appUrl";
import { StageRuleError } from "@/lib/trainerStageRules";

export async function POST(request, { params }) {
  try {
    const authResult = await requireRole(["admin"]);
    if (authResult.error) return authResult.error;

    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const result = await inviteTrainerApplicant(id, {
      confirmUpgrade: Boolean(body?.confirmUpgrade),
      baseUrl: getAppBaseUrl(request),
      admin: {
        id: authResult.user.id,
        name: authResult.user.name || "Admin",
        role: authResult.user.role,
      },
    });

    if (result.requiresUpgradeConfirm) {
      return NextResponse.json({
        requiresUpgradeConfirm: true,
        existingUser: result.existingUser,
      });
    }

    return NextResponse.json({
      ok: true,
      requiresUpgradeConfirm: false,
      application: result.application,
      inviteUrl: result.inviteUrl,
      expiresAt: result.expiresAt,
      userId: result.userId,
      upgradedExisting: result.upgradedExisting,
    });
  } catch (err) {
    if (err instanceof StageRuleError) {
      const status =
        err.code === "NOT_FOUND"
          ? 404
          : err.code === "CONFLICTING_ROLE" || err.code === "INVALID_STAGE"
            ? 409
            : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("POST /api/admin/applications/[id]/invite error:", err);
    return NextResponse.json({ error: "Failed to invite applicant." }, { status: 500 });
  }
}
