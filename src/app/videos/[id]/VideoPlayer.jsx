"use client";

import { useState } from "react";
import { LoaderCircle, Play } from "lucide-react";

export default function VideoPlayer({
  videoUrl,
  thumbnail,
  title,
  isPlayable,
}) {
  const [playing, setPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handlePlay = () => {
    if (!isPlayable) {
      return;
    }

    setIsLoading(true);
    setPlaying(true);
  };

  if (playing && isPlayable) {
    return (
      <div className="relative aspect-video w-full bg-black">
        {isLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black">
            <LoaderCircle size={32} className="animate-spin text-white" />
          </div>
        )}

        <video
          src={videoUrl}
          controls
          autoPlay
          playsInline
          onCanPlay={() => setIsLoading(false)}
          onError={() => setIsLoading(false)}
          className="h-full w-full bg-black object-contain"
        />
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black">
      {thumbnail ? (
        <img
          src={thumbnail}
          alt={title}
          className="h-full w-full object-cover opacity-70"
        />
      ) : (
        <div className="h-full w-full bg-gradient-to-br from-gray-800 to-black" />
      )}

      <div className="absolute inset-0 bg-black/45" />

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-white">
        <button
          type="button"
          onClick={handlePlay}
          aria-label={`Play ${title}`}
          className="group flex h-16 w-16 items-center justify-center rounded-full bg-white text-black shadow-xl transition-transform duration-300 hover:scale-110 active:scale-95"
        >
          <Play size={27} className="ml-1" fill="currentColor" />
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-0 p-5 text-white md:p-7">
        <p className="max-w-2xl text-xl font-bold leading-tight md:text-2xl">
          {title}
        </p>
      </div>
    </div>
  );
}
