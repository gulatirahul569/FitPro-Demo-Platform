import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Eye,
  Film,
  PlayCircle,
  Sparkles,
  Star,
  UserRound,
} from "lucide-react";

import { videos as mockVideos } from "@/data/videos";
import { getApprovedVideoById } from "@/lib/models/video";

import VideoPlayer from "./VideoPlayer";
import Reveal from "@/components/ui/Reveal";

const CATEGORY_LABELS = {
  "muscle-building": "Muscle Building",
  "weight-loss": "Weight Loss",
  "yoga-mobility": "Yoga & Mobility",
  "fitness-cardio": "Fitness & Cardio",
};

async function getVideo(id) {
  const numericId = Number(id);

  /*
    Mock videos remain available to everyone.
  */
  if (!Number.isNaN(numericId)) {
    const mockVideo = mockVideos.find((video) => video.id === numericId);

    if (!mockVideo) {
      return null;
    }

    return {
      id: mockVideo.id,
      title: mockVideo.title,
      trainer: mockVideo.trainer,
      trainerId: mockVideo.trainerId || null,
      thumbnail: mockVideo.thumbnail,
      videoUrl: mockVideo.videoUrl,
      category: mockVideo.category || "",
      description: mockVideo.description,
      rating: mockVideo.rating || 5,
      duration: mockVideo.duration || "—",
      views: mockVideo.views || "New",
      isMockVideo: true,
    };
  }

  const databaseVideo = await getApprovedVideoById(id);

  if (!databaseVideo) {
    return null;
  }

  return {
    id: databaseVideo._id.toString(),
    title: databaseVideo.title,
    trainer: databaseVideo.trainerName,
    trainerId: databaseVideo.trainerId?.toString(),
    thumbnail: databaseVideo.thumbnail,
    videoUrl: databaseVideo.videoUrl,
    category: databaseVideo.category || "",
    description: databaseVideo.description,
    rating: databaseVideo.rating || 5,
    duration: databaseVideo.duration || "—",
    views: databaseVideo.views || "New",
    createdAt: databaseVideo.createdAt,
    uploadedAt: databaseVideo.uploadedAt,
    isMockVideo: false,
  };
}

export default async function VideoDetailPage({ params }) {
  const { id } = await params;

  const video = await getVideo(id);

  if (!video) {
    notFound();
  }

  const trainerInitial = video.trainer?.charAt(0)?.toUpperCase() || "K";
  const safeVideoUrl = video.videoUrl;
  const backHref = video.trainerId ? `/trainers/${video.trainerId}` : "/videos";
  const backLabel = video.trainerId ? `Back to ${video.trainer}` : "Back to videos";
  const categoryLabel =
    CATEGORY_LABELS[video.category?.toLowerCase?.()] || "Training Session";

  return (
    <section className="min-h-screen bg-gray-50/70 pt-6 md:pt-10">
      <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        {/* Top Navigation Row */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 transition-colors hover:text-black"
          >
            <ArrowLeft size={16} />
            {backLabel}
          </Link>

          <Link
            href="/videos"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 transition-colors hover:text-black"
          >
            <Film size={15} />
            All Videos
          </Link>
        </div>

        {/* Video player */}
        <Reveal>
          <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-black shadow-xl shadow-black/10 sm:rounded-[2rem]">
            <VideoPlayer
              videoUrl={safeVideoUrl}
              thumbnail={video.thumbnail}
              title={video.title}
              isPlayable={Boolean(safeVideoUrl)}
            />
          </div>
        </Reveal>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Main details card */}
          <Reveal delay={80}>
            <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm sm:rounded-[2rem] sm:p-8 lg:p-10">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-800">
                  <Sparkles size={12} className="text-[#46670f]" />
                  {categoryLabel}
                </span>
              </div>

              <h1 className="text-2xl font-black leading-tight tracking-tight text-black sm:text-4xl">
                {video.title}
              </h1>

              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-y border-gray-200/80 py-4 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <Star
                    size={16}
                    className="fill-amber-400 text-amber-400"
                  />
                  <span className="font-bold text-black">
                    {Number(video.rating || 0).toFixed(1)}
                  </span>
                  <span>rating</span>
                </div>

                <div className="flex items-center gap-2">
                  <Eye size={16} className="text-gray-500" />
                  <span>{video.views} views</span>
                </div>

                {video.duration && video.duration !== "—" && (
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-gray-500" />
                    <span>{video.duration}</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <PlayCircle size={16} className="text-[#46670f]" />
                  <span className="font-medium text-black">
                    {safeVideoUrl ? "Ready to stream" : "Demo overview"}
                  </span>
                </div>
              </div>

              <div className="mt-7">
                <h2 className="text-lg font-extrabold uppercase tracking-wide text-black">
                  About this workout
                </h2>

                <p className="mt-3 max-w-3xl text-sm leading-7 text-gray-600 sm:text-base">
                  {video.description ||
                    "Follow this trainer-led workout at your own pace and focus on good form throughout the session."}
                </p>
              </div>
            </div>
          </Reveal>

          {/* Right sidebar */}
          <Reveal delay={160}>
            <aside className="space-y-6">
              {/* Trainer card */}
              <div className="rounded-[2rem] border border-gray-200/80 bg-white p-6 shadow-sm sm:p-7">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                  Created by
                </p>

                <div className="mt-4 flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-black text-lg font-black text-white">
                    {trainerInitial}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-black">
                      {video.trainer || "KP WELLORA Trainer"}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-gray-500">
                      Certified KP WELLORA Coach
                    </p>
                  </div>
                </div>

                {video.trainerId ? (
                  <div className="mt-6 space-y-2.5">
                    <Link
                      href={`/trainers/${video.trainerId}`}
                      className="group flex w-full items-center justify-center gap-2 rounded-full border border-black bg-white px-4 py-3 text-sm font-bold text-black transition-all hover:bg-black hover:text-white"
                    >
                      <UserRound size={16} />
                      View Trainer Profile
                      <ArrowRight
                        size={15}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </Link>

                    <Link
                      href={`/trainers/${video.trainerId}/videos`}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-4 py-2.5 text-xs font-bold text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-100"
                    >
                      <Film size={14} />
                      More by {video.trainer?.split(" ")[0] || "Trainer"}
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-500">
                    <UserRound size={16} />
                    KP WELLORA Trainer
                  </div>
                )}
              </div>

              {/* In-Home Demo CTA Card */}
              <div className="rounded-[2rem] bg-black p-6 text-white shadow-lg sm:p-7">
                <h3 className="text-lg font-black">Want 1-on-1 Coaching?</h3>
                <p className="mt-2 text-sm leading-6 text-gray-300">
                  Experience personalized in-home training with a coach matched
                  to your fitness goals.
                </p>
                <Link
                  href="/book-demo"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-wellness px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-wellness-dark"
                >
                  Book a Demo
                  <ArrowRight size={16} />
                </Link>
              </div>
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
