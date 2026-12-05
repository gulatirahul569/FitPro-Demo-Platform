import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  listTrainerPayouts,
  markPayoutPaid,
  voidPayout,
} from "@/lib/models/payout";

export async function GET(request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "trainer") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payouts = await listTrainerPayouts(session.user.id);
  return NextResponse.json({ payouts });
}
