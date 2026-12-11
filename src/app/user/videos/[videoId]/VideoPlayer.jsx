"use client";

import { Play } from "lucide-react";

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
  isPlayable = true,
}) {
  if (!isPlayable || !videoUrl) {
    return (
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={title}
            className="h-full w-full object-cover opacity-60"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gray-900 text-white">
            <Play size={48} className="opacity-40" />
          </div>
        )}

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/80 text-white">
            <Play size={28} />
          </div>
        </div>
      </div>
    );
  }

  const youTubeId = getYouTubeId(videoUrl);
  const isEmbed =
    Boolean(youTubeId) || videoUrl.includes("vimeo") || videoUrl.includes("embed");
  const embedSrc = youTubeId
    ? `https://www.youtube.com/embed/${youTubeId}?rel=0`
    : videoUrl;

  if (isEmbed) {
    return (
      <div className="aspect-video w-full overflow-hidden bg-black">
        <iframe
          src={embedSrc}
          title={title}
          className="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div className="aspect-video w-full overflow-hidden bg-black">
      <video
        src={videoUrl}
        poster={thumbnail}
        controls
        playsInline
        className="h-full w-full object-contain"
      />
    </div>
  );
}
