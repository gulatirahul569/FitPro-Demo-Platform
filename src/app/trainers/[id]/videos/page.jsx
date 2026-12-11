import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Play,
  Video,
  Sparkles,
  Film,
} from "lucide-react";

import { getTrainerProfile } from "@/lib/models/trainerProfile";
import { getVideosByTrainer } from "@/lib/models/video";
import { FEATURES } from "@/lib/features";
import { checkTrainerSelectable } from "@/lib/trainerEligibility";
import PackageImage from "@/components/packages/PackageImage";

export default async function TrainerVideosPage({ params }) {
  const { id } = await params;

  const trainer = await getTrainerProfile(id);
  const selectable = checkTrainerSelectable(trainer, {
    requireListed: true,
    enforceVerification: FEATURES.trainerVerification,
  });

  if (!selectable.ok) {
    notFound();
  }

  const allVideos = await getVideosByTrainer(id);

  const videos = allVideos
    .filter((video) => video.status === "approved")
    .sort((firstVideo, secondVideo) => {
      const firstVideoDate = new Date(
        firstVideo.createdAt || firstVideo.uploadedAt || 0
      ).getTime();

      const secondVideoDate = new Date(
        secondVideo.createdAt || secondVideo.uploadedAt || 0
      ).getTime();

      return firstVideoDate - secondVideoDate;
    })
    .map((video) => ({
      ...video,
      _id: video._id.toString(),
    }));

  return (
    <div className="min-h-screen bg-white">
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 md:pt-12 lg:px-8">
        {/* Back button */}
        <Link
          href={`/trainers/${id}`}
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-gray-400 transition-all duration-300 hover:-translate-x-1 hover:text-black"
        >
          <ArrowLeft size={16} />
          Back to {trainer.name}&apos;s Profile
        </Link>

        {/* Modern Header Banner */}
        <div className="mb-10 overflow-hidden rounded-3xl bg-gray-50 p-6 ring-1 ring-black/5 sm:mb-14 sm:rounded-[2.5rem] sm:p-12">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-black/5 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-black">
                <Sparkles size={14} className="text-black" /> Training Library
              </div>
              <h1 className="text-3xl font-black tracking-tight text-black sm:text-5xl">
                Workouts by {trainer.name}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-gray-600 sm:text-lg">
                Explore specialized workouts, fitness tips, and training sessions created by{" "}
                {trainer.name?.split(" ")[0] || trainer.name}.
              </p>
            </div>
            {trainer.photo && (
              <div className="flex items-center gap-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-gray-100">
                  <PackageImage
                    src={trainer.photo}
                    alt={trainer.name}
                    sizes="64px"
                    className="object-cover object-top"
                  />
                </div>
                <div>
                  <h4 className="font-bold text-black">{trainer.name}</h4>
                  <p className="text-xs font-medium text-gray-400">{trainer.specialization}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Empty state */}
        {videos.length === 0 ? (
          <div className="rounded-[2.5rem] border border-gray-100 bg-gray-50 p-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-black/5 text-gray-400">
              <Film size={32} />
            </div>

            <h2 className="mt-6 text-2xl font-black text-black">
              No videos available yet
            </h2>

            <p className="mt-2 text-sm text-gray-500 max-w-sm mx-auto">
              New training content will appear here once uploaded and verified.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {videos.map((video, index) => {
              const videoId = video._id || video.id;

              return (
                <Link key={videoId} href={`/videos/${videoId}`}>
                  <article className="group h-full overflow-hidden rounded-[2rem] border border-gray-100 bg-white transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-black/10 ring-1 ring-black/[0.02]">
                    {/* Thumbnail */}
                    <div className="relative aspect-video overflow-hidden bg-gray-100">
                      {video.thumbnail ? (
                        <PackageImage
                          src={video.thumbnail}
                          alt={video.title}
                          variant="quarter"
                          loading={index < 4 ? "eager" : "lazy"}
                          className="object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gray-200">
                          <Video size={34} className="text-gray-400" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent transition-opacity duration-300 group-hover:opacity-80" />

                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-xl transition-transform duration-300 group-hover:scale-110">
                          <Play
                            size={20}
                            className="ml-1 text-black"
                            fill="currentColor"
                          />
                        </div>
                      </div>

                      {video.duration && video.duration !== "—" && (
                        <span className="absolute bottom-3 right-3 rounded-xl bg-black/80 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
                          {video.duration}
                        </span>
                      )}

                      <span className="absolute top-3 left-3 rounded-xl bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-black backdrop-blur-sm">
                        Session #{index + 1}
                      </span>
                    </div>

                    {/* Details */}
                    <div className="flex flex-col p-6">
                      <h2 className="line-clamp-2 text-xl font-black leading-snug text-black group-hover:text-black transition-colors">
                        {video.title}
                      </h2>

                      <p className="mt-2 text-sm text-gray-500 line-clamp-2">
                        {video.description || "In-depth workout and coaching session."}
                      </p>

                      <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
                        <span className="text-xs font-bold text-gray-400">HD Video</span>
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-black group-hover:text-black transition-colors">
                          Watch Now
                          <ArrowRight
                            size={16}
                            className="transition-transform duration-300 group-hover:translate-x-1 text-black"
                          />
                        </span>
                      </div>
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
