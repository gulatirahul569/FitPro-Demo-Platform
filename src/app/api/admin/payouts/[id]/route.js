import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { markPayoutPaid, voidPayout } from "@/lib/models/payout";

export async function PATCH(request, { params }) {
  const authResult = await requireRole(["admin"]);
  if (authResult.error) return authResult.error;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const action = body?.action;

  const admin = {
    id: authResult.user.id,
    name: authResult.user.name || "Admin",
    role: authResult.user.role,
  };

  if (action === "pay") {
    const updated = await markPayoutPaid(id, admin);
    if (!updated) return NextResponse.json({ error: "Payout not found." }, { status: 404 });
    return NextResponse.json({ ok: true, payout: updated });
  }

  if (action === "void") {
    const updated = await voidPayout(id, { reason: body?.reason || "Voided by admin", admin });
    if (!updated) return NextResponse.json({ error: "Payout not found." }, { status: 404 });
    return NextResponse.json({ ok: true, payout: updated });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
