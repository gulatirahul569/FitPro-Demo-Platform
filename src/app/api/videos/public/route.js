import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAllTrainersWithDemoVideos } from "@/lib/models/video";

export async function GET() {
  const db = await getDb();
  const approvedVideos = await db
    .collection("trainerVideos")
    .find({ status: "approved" })
    .sort({ createdAt: -1 })
    .toArray();

  const videos = approvedVideos.map((v) => ({
    id: v._id.toString(),
    title: v.title,
    trainer: v.trainerName,
    trainerId: v.trainerId,
    thumbnail: v.thumbnail || "",
    videoUrl: v.videoUrl,
    description: v.description || "",
    rating: 5.0, // placeholder until video-specific ratings exist
    duration: v.duration || "—",
    views: v.views || "New",
    isDbVideo: true,
  }));

  return NextResponse.json({ videos });
}