import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Eye,
  PlayCircle,
  Star,
  UserRound,
} from "lucide-react";

import { videos as mockVideos } from "@/data/videos";
import { getApprovedVideoById } from "@/lib/models/video";

import VideoPlayer from "./VideoPlayer";
import Reveal from "@/components/ui/Reveal";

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

  return (
    <section className="min-h-screen bg-gray-50 pt-10 md:pt-20 lg:pt-20">
      <div className="mx-auto max-w-6xl px-6 pb-20 md:px-12">
        <Link
          href={backHref}
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-black/55 transition-all duration-300 hover:-translate-x-1 hover:text-black"
        >
          <ArrowLeft size={17} />
          {backLabel}
        </Link>

        {/* Video player */}
        <Reveal>
          <div className="overflow-hidden rounded-3xl border border-black/10 bg-black shadow-xl shadow-black/10">
            <VideoPlayer
              videoUrl={safeVideoUrl}
              thumbnail={video.thumbnail}
              title={video.title}
              isPlayable={Boolean(safeVideoUrl)}
              isLocked={false}
              isDemo={false}
            />
          </div>
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          {/* Main details */}
          <div>
            <Reveal delay={80}>
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-black/40 sm:text-xs">
                Trainer Video
              </p>

              <h1 className="text-3xl font-black leading-tight text-black sm:text-4xl md:text-5xl">
                {video.title}
              </h1>

              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-y border-black/10 py-5 text-sm text-black/55">
                <div className="flex items-center gap-2">
                  <Star
                    size={17}
                    className="fill-yellow-400 text-yellow-400"
                  />

                  <span className="font-bold text-black">
                    {Number(video.rating || 0).toFixed(1)}
                  </span>

                  <span>rating</span>
                </div>

                <div className="flex items-center gap-2">
                  <Eye size={17} />
                  <span>{video.views} views</span>
                </div>

                {video.duration && video.duration !== "—" && (
                  <div className="flex items-center gap-2">
                    <Clock size={17} />
                    <span>{video.duration}</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <PlayCircle size={17} />
                  <span>Available to watch</span>
                </div>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="mt-8">
                <h2 className="text-2xl font-black text-black">
                  About this workout
                </h2>

                <p className="mt-4 max-w-3xl text-sm leading-7 text-black/60 sm:text-base">
                  {video.description ||
                    "Follow this trainer-led workout at your own pace and focus on good form throughout the session."}
                </p>
              </div>
            </Reveal>
          </div>

          {/* Trainer card */}
          <Reveal delay={200}>
            <aside className="h-fit rounded-3xl border border-black/10 bg-white p-6 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-black/40">
                Created by
              </p>

              <div className="mt-5 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-lg font-black text-white">
                  {trainerInitial}
                </div>

                <div className="min-w-0">
                  <p className="truncate font-bold text-black">
                    {video.trainer || "KP WELLORA Trainer"}
                  </p>

                  <p className="mt-1 text-sm text-black/45">
                    Certified fitness trainer
                  </p>
                </div>
              </div>

              {video.trainerId ? (
                <Link
                  href={`/trainers/${video.trainerId}`}
                  className="group mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-black px-4 py-3 text-sm font-bold text-black transition-all duration-300 hover:-translate-y-0.5 hover:bg-black hover:text-white"
                >
                  <UserRound size={17} />
                  View trainer profile

                  <ArrowRight
                    size={16}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </Link>
              ) : (
                <div className="mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-black/10 bg-gray-50 px-4 py-3 text-sm font-semibold text-black/45">
                  <UserRound size={17} />
                  KP WELLORA trainer
                </div>
              )}
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
