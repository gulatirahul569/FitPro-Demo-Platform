import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { FEATURES } from "@/lib/features";
import { listPossibleMatches } from "@/lib/models/customer";

export async function GET() {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { error } = await requireRole(["admin"]);
  if (error) return error;

  const matches = await listPossibleMatches();
  return NextResponse.json({ matches });
}
