import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import {
  addTrainerStrike,
  removeTrainerStrike,
  sanitizeTrainerProfileForRole,
  TrainerProfileRuleError,
} from "@/lib/models/trainerProfile";

export async function POST(request, { params }) {
  const authResult = await requireRole(["admin"]);
  if (authResult.error) return authResult.error;

  try {
    const { userId } = await params;
    const body = await request.json();

    const updated = await addTrainerStrike(userId, {
      type: body?.type,
      reason: body?.reason,
      actor: {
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
    const msg = err?.message || "Failed to add strike.";
    if (msg.includes("Invalid strike type") || msg.includes("reason is required")) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error("POST /api/admin/trainers/[userId]/strikes error:", err);
    return NextResponse.json({ error: "Failed to record strike." }, { status: 500 });
  }
}

async function handleRemove(request, { params }) {
  const authResult = await requireRole(["admin"]);
  if (authResult.error) return authResult.error;

  try {
    const { userId } = await params;
    const body = await request.json();

    const updated = await removeTrainerStrike(userId, body?.strikeId, {
      note: body?.note,
      actor: {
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
      return NextResponse.json({ error: err.message, code: err.code }, { status: 404 });
    }
    const msg = err?.message || "Failed to remove strike.";
    if (msg.includes("required") || msg.includes("not found")) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error("DELETE /api/admin/trainers/[userId]/strikes error:", err);
    return NextResponse.json({ error: "Failed to remove strike." }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  return handleRemove(request, context);
}

export async function PATCH(request, context) {
  return handleRemove(request, context);
}
