import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { listTrainerPayouts } from "@/lib/models/payout";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payouts = await listTrainerPayouts(session.user.id);
  return NextResponse.json({ payouts });
}
