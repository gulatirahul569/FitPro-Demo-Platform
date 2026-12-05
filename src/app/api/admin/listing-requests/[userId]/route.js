import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { reviewListingRequest } from "@/lib/models/trainerProfile";
import { StageRuleError } from "@/lib/trainerStageRules";

export async function PATCH(request, { params }) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId } = await params;
  const { decision, adminNote } = await request.json();

  if (!["approved", "rejected"].includes(decision)) {
    return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
  }

  try {
    const updated = await reviewListingRequest(userId, decision, session.user.id, adminNote);

    if (!updated) {
      return NextResponse.json(
        { error: "Request not found or already reviewed." },
        { status: 404 }
      );
    }

    return NextResponse.json({ profile: updated });
  } catch (err) {
    if (err instanceof StageRuleError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    console.error("PATCH /api/admin/listing-requests/[userId] error:", err);
    return NextResponse.json({ error: "Failed to update listing request." }, { status: 500 });
  }
}
