"use client";

import { useState } from "react";
import { LoaderCircle, Play, VideoOff } from "lucide-react";
import PackageImage from "@/components/packages/PackageImage";

function getYouTubeId(url) {
  if (!url || typeof url !== "string") return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{6,})/
  );
  return match ? match[1] : null;
}

export default function VideoPlayer({
  videoUrl,
  thumbnail,
  title,
  isPlayable,
}) {
  const [playing, setPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const youTubeId = getYouTubeId(videoUrl);

  const handlePlay = () => {
    if (!isPlayable) return;
    setIsLoading(true);
    setPlaying(true);
  };

  if (playing && isPlayable) {
    return (
      <div className="relative aspect-video w-full bg-black">
        {isLoading && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black">
            <LoaderCircle size={32} className="animate-spin text-white" />
          </div>
        )}

        {youTubeId ? (
          <iframe
            src={`https://www.youtube.com/embed/${youTubeId}?autoplay=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            onLoad={() => setIsLoading(false)}
            className="h-full w-full"
          />
        ) : (
          <video
            src={videoUrl}
            controls
            autoPlay
            playsInline
            onCanPlay={() => setIsLoading(false)}
            onError={() => setIsLoading(false)}
            className="h-full w-full bg-black object-contain"
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black">
      {thumbnail ? (
        <PackageImage
          src={thumbnail}
          alt={title}
          priority
          sizes="(min-width: 1024px) 1152px, 100vw"
          className="object-cover opacity-80"
        />
      ) : (
        <div className="h-full w-full bg-gradient-to-br from-slate-800 to-black" />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
        {isPlayable ? (
          <button
            type="button"
            onClick={handlePlay}
            aria-label={`Play ${title}`}
            className="group flex h-16 w-16 items-center justify-center rounded-full bg-white text-black shadow-2xl transition-transform duration-300 hover:scale-110 active:scale-95"
          >
            <Play size={26} className="ml-1" fill="currentColor" />
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/65 px-4 py-2 text-xs font-semibold text-white/90 backdrop-blur-md">
            <VideoOff size={15} />
            Sample preview — full video uploaded soon
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 text-white md:p-8">
        <p className="max-w-2xl text-xl font-bold leading-tight drop-shadow-sm md:text-2xl">
          {title}
        </p>
      </div>
    </div>
  );
}
