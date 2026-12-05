import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import {
  getTrainerApplicationById,
  updateTrainerApplicationPipeline,
} from "@/lib/models/trainerApplication";
import { StageRuleError } from "@/lib/trainerStageRules";

export async function GET(_request, { params }) {
  try {
    const authResult = await requireRole(["admin"]);
    if (authResult.error) return authResult.error;

    const { id } = await params;
    const application = await getTrainerApplicationById(id);
    if (!application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    return NextResponse.json({ application });
  } catch (err) {
    console.error("GET /api/admin/applications/[id] error:", err);
    return NextResponse.json({ error: "Failed to load application." }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const authResult = await requireRole(["admin"]);
    if (authResult.error) return authResult.error;

    const { id } = await params;
    const body = await request.json();

    const updated = await updateTrainerApplicationPipeline(id, body, {
      id: authResult.user.id,
      name: authResult.user.name || "Admin",
      role: authResult.user.role,
    });

    return NextResponse.json({ ok: true, application: updated });
  } catch (err) {
    if (err instanceof StageRuleError) {
      const status =
        err.code === "NOT_FOUND"
          ? 404
          : err.code === "INVALID_TRANSITION"
            ? 409
            : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("PATCH /api/admin/applications/[id] error:", err);
    return NextResponse.json({ error: "Failed to update application." }, { status: 500 });
  }
}
