import { getDb } from "@/lib/db";
import { buildLeaderboard } from "@/lib/leaderboardRules";

export async function getTrainerLeaderboardData(trainerId, period = "week") {
  const db = await getDb();

  // 1. Get all trainers
  const trainers = await db
    .collection("users")
    .find({ role: "trainer" })
    .project({ _id: 1, name: 1 })
    .toArray();

  const trainerProfiles = trainers.map((t) => ({
    userId: t._id.toString(),
    name: t.name,
  }));

  // 2. Get all completed bookings for all trainers
  const bookings = await db
    .collection("demoBookings")
    .find({ status: "Completed" })
    .project({ trainerId: 1, kind: 1, status: 1, date: 1, completedAt: 1 })
    .toArray();

  // 3. Build & Rank
  const leaderboard = buildLeaderboard(trainerProfiles, bookings, { period });

  // 4. Find logged-in trainer's rank
  const myRank = leaderboard.find((t) => t.trainerId === trainerId) || null;

  return {
    leaderboard,
    myRank,
  };
}
