import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { getUnlockedTrainers } from "@/lib/models/booking";

export async function GET() {
  const session = await auth();

  if (!session?.user || session.user.role !== "user") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();

  // 1) Trainers this customer has access to
  const trainers = await getUnlockedTrainers(session.user);
  const trainerIds = trainers.map((t) => t.id);

  if (trainerIds.length === 0) {
    return NextResponse.json({ videos: [], trainers });
  }

  // 2) Get all approved videos from those trainers
  const videos = await db
    .collection("trainerVideos")
    .find({
      trainerId: { $in: trainerIds },
      status: "approved",
    })
    .sort({ createdAt: -1 })
    .toArray();

  // 3) Serialize for client
  const serialized = videos.map((v) => ({
    id: v._id.toString(),
    trainerId: v.trainerId,
    trainerName: v.trainerName,
    title: v.title,
    description: v.description || "",
    videoUrl: v.videoUrl,
    thumbnail: v.thumbnail || "",
    isDemo: !!v.isDemo,
    status: v.status,
  }));

  return NextResponse.json({ videos: serialized, trainers });
}