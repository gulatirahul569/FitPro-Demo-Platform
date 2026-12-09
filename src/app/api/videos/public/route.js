import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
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
      category: v.category || "",
      rating: v.rating || 5.0,
      duration: v.duration || "—",
      views: v.views || "New",
      isDbVideo: true,
    }));

    return NextResponse.json({ videos });
  } catch (error) {
    console.error("Failed to fetch public videos:", error);
    return NextResponse.json({ videos: [] });
  }
}