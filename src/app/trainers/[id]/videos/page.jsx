import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Play,
  Video,
} from "lucide-react";

import { getTrainerProfile } from "@/lib/models/trainerProfile";
import { getVideosByTrainer } from "@/lib/models/video";

export default async function TrainerVideosPage({ params }) {
  const { id } = await params;

  const trainer = await getTrainerProfile(id);

  if (!trainer || !trainer.isListed) {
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
    <section className="min-h-screen bg-gray-50 md:pt-20 lg:pt-20">
      <div className="mx-auto max-w-7xl px-6 pb-20 md:px-12">
        {/* Back button */}
        <Link
          href={`/trainers/${id}`}
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-black/55 transition-all duration-300 hover:-translate-x-1 hover:text-black"
        >
          <ArrowLeft size={17} />
          Back to {trainer.name}
        </Link>

        {/* Page heading */}
        <div className="mb-10 max-w-2xl">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-black/40 sm:text-xs">
            Training library
          </p>

          <h1 className="text-4xl font-black tracking-tight text-black md:text-5xl">
            Videos by {trainer.name}
          </h1>

          <p className="mt-4 text-base leading-7 text-black/60">
            Explore workouts, tips, and training sessions created by{" "}
            {trainer.name.split(" ")[0]}. All videos are available to watch.
          </p>
        </div>

        {/* Empty state */}
        {videos.length === 0 ? (
          <div className="rounded-3xl border border-black/10 bg-white p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-50">
              <Video size={26} className="text-black/40" />
            </div>

            <h2 className="mt-5 text-xl font-bold text-black">
              No videos available yet
            </h2>

            <p className="mt-2 text-sm text-black/50">
              New training content will appear here soon.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video, index) => {
              const videoId = video._id || video.id;

              return (
                <Link key={videoId} href={`/videos/${videoId}`}>
                  <article className="group h-full overflow-hidden rounded-3xl border border-black/10 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-black/20 hover:shadow-xl">
                    {/* Thumbnail */}
                    <div className="relative aspect-video overflow-hidden bg-gray-100">
                      {video.thumbnail ? (
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gray-200">
                          <Video size={34} className="text-gray-400" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-black/20 transition-colors duration-300 group-hover:bg-black/35" />

                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform duration-300 group-hover:scale-110">
                          <Play
                            size={22}
                            className="ml-1"
                            fill="currentColor"
                          />
                        </div>
                      </div>

                      {video.duration && video.duration !== "—" && (
                        <span className="absolute bottom-3 right-3 rounded-md bg-black/80 px-2 py-1 text-xs font-medium text-white">
                          {video.duration}
                        </span>
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex min-h-[145px] flex-col p-5">
                      <h2 className="line-clamp-2 text-lg font-black leading-snug text-black">
                        {video.title}
                      </h2>

                      <p className="mt-2 text-sm text-black/50">
                        Watch training video
                      </p>

                      <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-bold text-black">
                        Watch video
                        <ArrowRight
                          size={16}
                          className="transition-transform duration-300 group-hover:translate-x-1"
                        />
                      </span>
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
