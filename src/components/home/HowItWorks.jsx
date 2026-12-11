"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import { PulseRings } from "@/components/ui/Decor";
import PackageImage from "@/components/packages/PackageImage";

// ====== PUT YOUR YOUTUBE VIDEO LINK HERE ======
// Works with: youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/...
const YOUTUBE_URL = "https://youtube.com/shorts/MH70SxYsBMw?si=DW7EoMD5B82rioY4";

const steps = [
  {
    number: "01",
    title: "Choose a package",
    description: "Pick the package that suits your goals.",
    image: "/images/pexels-416778.webp",
    imagePosition: "object-[70%_35%]",
  },
  {
    number: "02",
    title: "Request a demo",
    description: "Share your location and three preferred time slots.",
    image: "/about-hero-branded.webp",
    imagePosition: "object-[75%_18%]",
  },
  {
    number: "03",
    title: "We contact you",
    description:
      "Our team calls to agree a time and check trainer availability.",
    image: "/images/pexels-3184291.webp",
    imagePosition: "object-[center_30%]",
  },
  {
    number: "04",
    title: "Meet your trainer",
    description: "Confirm your booking and train with your trainer at home.",
    image: "/5.webp",
    imagePosition: "object-[center_32%]",
  },
];

// Pulls the video ID out of any common YouTube link format
function getYouTubeId(url) {
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{6,})/
  );
  return match ? match[1] : null;
}

function VideoCard() {
  const videoId = getYouTubeId(YOUTUBE_URL);

  const cardRef = useRef(null);
  const iframeRef = useRef(null);
  const iframeReady = useRef(false);
  const inViewRef = useRef(false);

  const [started, setStarted] = useState(false); // iframe mounted (first time 50% visible)
  const [inView, setInView] = useState(false);
  const [muted, setMuted] = useState(true);

  // Send play/pause/mute commands to the YouTube player
  const sendCommand = (func) => {
    if (!iframeReady.current || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      JSON.stringify({ event: "command", func, args: [] }),
      "*"
    );
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    sendCommand(nextMuted ? "mute" : "unMute");
  };

  // Watch the card: play when >= 50% visible, pause when not
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.intersectionRatio >= 0.5;
        inViewRef.current = visible;
        setInView(visible);
        if (visible) setStarted(true);
      },
      { threshold: [0, 0.5, 1] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (started) sendCommand(inView ? "playVideo" : "pauseVideo");
  }, [inView, started]);

  const src = videoId
    ? `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&controls=0&iv_load_policy=3&fs=0&modestbranding=1&playsinline=1&rel=0&loop=1&playlist=${videoId}&enablejsapi=1`
    : null;

  return (
    /*
      Mobile: normal 9:16 iPhone 16 frame, centered.
      md and up: this box fills the video column (absolute), and the phone inside
      takes the full height of the steps column. Its width follows from 9:16.
    */
    <div className="relative mx-auto w-full max-w-[330px] sm:max-w-[360px] md:absolute md:inset-0 md:mx-0 md:flex md:max-w-none md:justify-center">
      {/* Floating animation (desktop only, pauses on hover) */}
      <style>{`
        @keyframes phone-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        .phone-float { animation: phone-float 6s ease-in-out infinite; }
        .group:hover .phone-float { animation-play-state: paused; }
        @media (max-width: 767px), (prefers-reduced-motion: reduce) {
          .phone-float { animation: none; }
        }
      `}</style>

      <div
        ref={cardRef}
        className="group relative w-full transition-transform duration-500 ease-out hover:-translate-y-1 md:aspect-[9/17.5] md:h-full md:w-auto md:shrink-0"
      >
        {/* Soft glow behind the phone */}
        <div className="pointer-events-none absolute -inset-5 rounded-[3.5rem] bg-gradient-to-br from-wellness/20 via-slate-400/20 to-slate-600/30 opacity-75 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />

        <div className="phone-float relative md:h-full">
          {/* ===== iPHONE 16 TITANIUM CHASSIS ===== */}
          <div className="relative aspect-[9/17.5] w-full rounded-[3rem] bg-gradient-to-b from-slate-400/90 via-slate-700 to-slate-500 p-[3px] shadow-[0_28px_65px_-15px_rgba(15,23,42,0.55)] md:aspect-auto md:h-full">
            {/* Left side buttons: Action + Volume Up + Volume Down */}
            <span className="absolute -left-[3px] top-[14%] h-[3.5%] w-[3px] rounded-l bg-slate-500" />
            <span className="absolute -left-[3px] top-[21%] h-[6.5%] w-[3px] rounded-l bg-slate-500" />
            <span className="absolute -left-[3px] top-[29.5%] h-[6.5%] w-[3px] rounded-l bg-slate-500" />
            {/* Right side buttons: Power + Camera Control */}
            <span className="absolute -right-[3px] top-[23%] h-[10%] w-[3px] rounded-r bg-slate-500" />
            <span className="absolute -right-[3px] top-[58%] h-[7%] w-[3px] rounded-r bg-slate-600" />

            {/* Ultra-thin iPhone 16 bezel */}
            <div className="relative h-full w-full rounded-[2.85rem] bg-black p-[7px]">
              {/* ===== EDGE-TO-EDGE OLED SCREEN ===== */}
              <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[2.45rem] bg-black">
                {/* Top iOS Status Bar + Dynamic Island + Mute Toggle (never overlaps video title) */}
                <div className="relative z-20 flex h-9 shrink-0 items-center justify-between bg-black px-5 pt-1">
                  <span className="text-[11px] font-semibold tracking-tight text-white/85">
                    9:41
                  </span>

                  <div
                    aria-hidden="true"
                    className="flex h-[21px] w-[82px] items-center justify-end rounded-full bg-zinc-950 px-2 ring-1 ring-white/15"
                  >
                    <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-slate-900 ring-1 ring-indigo-950/80">
                      <span className="h-1 w-1 rounded-full bg-indigo-400/50" />
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute video" : "Mute video"}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25"
                  >
                    {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                  </button>
                </div>

                {/* Full-bleed video area cleanly framed below Dynamic Island */}
                <div className="relative flex-1 overflow-hidden bg-black">
                  {/* Poster shown until the player loads */}
                  {videoId && (
                    <div
                      className="absolute inset-0 scale-105 bg-cover bg-center"
                      style={{
                        backgroundImage: `url(https://img.youtube.com/vi/${videoId}/hqdefault.jpg)`,
                      }}
                    />
                  )}

                  {started && src && (
                    <iframe
                      ref={iframeRef}
                      className="absolute inset-0 h-full w-full"
                      src={src}
                      title="How it works video"
                      allow="autoplay; encrypted-media; picture-in-picture"
                      onLoad={() => {
                        iframeReady.current = true;
                        if (!inViewRef.current) sendCommand("pauseVideo");
                      }}
                    />
                  )}
                </div>

                {/* Bottom Home Indicator Strip (clear of YouTube watermark) */}
                <div className="relative z-20 flex h-4 shrink-0 items-center justify-center bg-black">
                  <span
                    aria-hidden="true"
                    className="h-1 w-24 rounded-full bg-white/55"
                  />
                </div>

                {/* Glass reflection & OLED inner edge */}
                <div className="pointer-events-none absolute inset-0 z-10 rounded-[2.45rem] bg-gradient-to-br from-white/10 via-transparent to-transparent ring-1 ring-inset ring-white/15" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="relative scroll-mt-24 overflow-hidden bg-[#e6e8f2] px-6 py-20 pt-3 md:px-12"
    >
      {/* Heartbeat ripples in the empty corner beside the heading (xl screens only) */}
      <PulseRings className="right-[4%] top-0 hidden origin-center scale-75 xl:block" />

      <div className="relative z-10 mx-auto max-w-full">
        <Reveal>
          <h2 className="mb-12 text-center text-3xl font-bold text-slate-900 md:mb-16 md:text-4xl">
            How It{" "}
            <span className="bg-slate-600 bg-clip-text text-transparent">
              Works
            </span>
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:items-stretch md:gap-10 lg:gap-12">
          {/* ================= VIDEO (same height as the steps on md+) ================= */}
          <Reveal className="relative">
            <VideoCard />
          </Reveal>

          {/* ================= STEPS ================= */}
          <Reveal>
          <div className="flex flex-col gap-4 sm:gap-5 md:gap-6">
            {steps.map((step) => (
              <div key={step.number}>
                <div className="group relative flex flex-col-reverse items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/20 sm:flex-row md:min-h-[132px]">
                  {/* Text Content */}
                  <div className="relative z-10 flex flex-1 items-center gap-3.5 p-4 pt-2 sm:gap-5 sm:p-5 lg:px-6">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/30 bg-white/15 text-sm font-black text-white backdrop-blur-sm transition-colors duration-300 group-hover:border-wellness group-hover:bg-wellness sm:h-12 sm:w-12 sm:text-base">
                      {step.number}
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white drop-shadow-sm sm:text-lg">
                        {step.title}
                      </h3>
                      <p className="mt-0.5 text-sm leading-6 text-slate-200 drop-shadow-sm sm:text-[15px]">
                        {step.description}
                      </p>
                    </div>
                  </div>

                  {/* Merged Photo Panel: full-width top strip on mobile, right-merged on sm+ */}
                  <div className="relative h-32 w-full shrink-0 overflow-hidden sm:-ml-16 sm:h-auto sm:w-52 md:w-56">
                    <PackageImage
                      src={step.image}
                      alt={step.title}
                      sizes="(min-width: 768px) 224px, (min-width: 640px) 208px, 100vw"
                      loading="eager"
                      className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${step.imagePosition}`}
                    />
                    <div
                      className="pointer-events-none absolute -bottom-1 inset-x-0 top-0 z-10 sm:hidden"
                      style={{
                        background:
                          "linear-gradient(to top, #0f172a 0%, #0f172a 12%, rgba(15, 23, 42, 0.55) 48%, rgba(15, 23, 42, 0) 100%)",
                      }}
                    />
                    <div
                      className="pointer-events-none absolute -inset-y-px -left-1 right-0 z-10 hidden sm:block"
                      style={{
                        background:
                          "linear-gradient(to right, #0f172a 0%, #0f172a 10%, rgba(15, 23, 42, 0.8) 34%, rgba(15, 23, 42, 0.22) 66%, rgba(15, 23, 42, 0) 100%)",
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}