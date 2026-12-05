import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { listAllPayouts } from "@/lib/models/payout";

export async function GET() {
  const authResult = await requireRole(["admin"]);
  if (authResult.error) return authResult.error;

  const payouts = await listAllPayouts();
  return NextResponse.json({ payouts });
}
