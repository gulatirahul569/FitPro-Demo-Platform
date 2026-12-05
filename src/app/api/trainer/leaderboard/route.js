import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getTrainerLeaderboardData } from "@/lib/models/leaderboard";

export async function GET(request) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") || "week";

  try {
    const data = await getTrainerLeaderboardData(session.user.id, period);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Leaderboard API error:", error);
    return NextResponse.json({ error: "Failed to load leaderboard." }, { status: 500 });
  }
}
