"use client";

import { useEffect, useRef, useState } from "react";
import Reveal from "@/components/ui/Reveal";
import { PulseRings } from "@/components/ui/Decor";
import PackageImage from "@/components/packages/PackageImage";

// ====== PUT YOUR YOUTUBE VIDEO LINK HERE ======
// Works with: youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/...
const YOUTUBE_URL = "https://youtube.com/shorts/MH70SxYsBMw?si=DW7EoMD5B82rioY4";

// ====== STEP CARD BACKGROUND IMAGE (placeholder, same for all 4) ======
// Replace this link, or give each step its own `image` below.
const STEP_IMAGE =
  "https://images.pexels.com/photos/3823039/pexels-photo-3823039.jpeg?auto=compress&cs=tinysrgb&w=1000";

const steps = [
  {
    number: "01",
    title: "Choose a package",
    description: "Pick the package that suits your goals.",
    image: "https://images.pexels.com/photos/34100808/pexels-photo-34100808.jpeg?auto=compress&cs=tinysrgb&w=1000",
  },
  {
    number: "02",
    title: "Request a demo",
    description: "Share your location and three preferred time slots.",
    image: "https://images.pexels.com/photos/36986181/pexels-photo-36986181.jpeg?auto=compress&cs=tinysrgb&w=1000",
  },
  {
    number: "03",
    title: "We contact you",
    description:
      "Our team calls to agree a time and check trainer availability.",
    image: "https://images.pexels.com/photos/6551075/pexels-photo-6551075.jpeg?auto=compress&cs=tinysrgb&w=1000",
  },
  {
    number: "04",
    title: "Meet your trainer",
    description: "Confirm your booking and train with your trainer at home.",
    image: "https://images.pexels.com/photos/29490926/pexels-photo-29490926.jpeg?auto=compress&cs=tinysrgb&w=1000",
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

  // Send play/pause commands to the YouTube player
  const sendCommand = (func) => {
    if (!iframeReady.current || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      JSON.stringify({ event: "command", func, args: [] }),
      "*"
    );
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
      },
      { threshold: [0, 0.5, 1] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (inView && !started) {
      setStarted(true); // first time: mount the player with autoplay
      return;
    }
    if (started) sendCommand(inView ? "playVideo" : "pauseVideo");
  }, [inView, started]);

  const src = videoId
    ? `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1&rel=0&loop=1&playlist=${videoId}&enablejsapi=1`
    : null;

  return (
    /*
      Mobile: normal 9:16 phone, centered.
      md and up: this box fills the video column (absolute), and the phone inside
      takes the full height of the steps column. Its width follows from 9:16.
    */
    <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[340px] md:absolute md:inset-0 md:mx-0 md:flex md:max-w-none md:justify-center">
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
        className="group relative w-full transition-transform duration-500 ease-out hover:-translate-y-1 md:aspect-[9/16] md:h-full md:w-auto md:shrink-0"
      >
        {/* Soft glow behind the phone */}
        <div className="pointer-events-none absolute -inset-5 rounded-[3rem] bg-gradient-to-br from-orange-400/30 via-slate-400/20 to-slate-600/30 opacity-70 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />

        <div className="phone-float relative md:h-full">
          {/* ===== PHONE BODY ===== */}
          <div className="relative aspect-[9/16] w-full rounded-[2.5rem] bg-gradient-to-b from-slate-500 via-slate-800 to-slate-600 p-[3px] shadow-2xl shadow-slate-900/40 md:aspect-auto md:h-full">
            {/* Side buttons: volume (left) */}
            <span className="absolute -left-[3px] top-[16%] h-[5%] w-[3px] rounded-l bg-slate-600" />
            <span className="absolute -left-[3px] top-[24%] h-[8%] w-[3px] rounded-l bg-slate-600" />
            {/* Side button: power (right) */}
            <span className="absolute -right-[3px] top-[22%] h-[10%] w-[3px] rounded-r bg-slate-600" />

            {/* Bezel */}
            <div className="relative h-full w-full rounded-[2.35rem] bg-slate-950 px-2.5 py-6">
              {/* Top bezel: speaker + camera */}
              <span className="absolute left-1/2 top-2.5 h-1 w-12 -translate-x-1/2 rounded-full bg-slate-700" />
              <span className="absolute left-[calc(50%+36px)] top-[9px] h-1.5 w-1.5 rounded-full bg-slate-700 ring-1 ring-slate-600" />

              {/* Bottom bezel: home bar */}
              <span className="absolute bottom-2 left-1/2 h-1 w-20 -translate-x-1/2 rounded-full bg-slate-600" />

              {/* ===== SCREEN ===== */}
              <div className="relative h-full w-full overflow-hidden rounded-[1.6rem] bg-slate-900">
                {/* Poster shown until the player loads */}
                {videoId && (
                  <div
                    className="absolute inset-0 bg-cover bg-center"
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
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                    onLoad={() => {
                      iframeReady.current = true;
                      // If the user already scrolled away before it loaded, pause it
                      if (!inViewRef.current) sendCommand("pauseVideo");
                    }}
                  />
                )}

                {/* Glass reflection (doesn't block clicks) */}
                <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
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

      <div className="relative z-10 mx-auto max-w-6xl">
        <Reveal>
          <h2 className="mb-12 text-center text-3xl font-bold text-slate-900 md:mb-16 md:text-4xl">
            How It{" "}
            <span className="bg-slate-600 bg-clip-text text-transparent">
              Works
            </span>
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:items-stretch md:gap-10 lg:gap-16">
          {/* ================= VIDEO (same height as the steps on md+) ================= */}
          <Reveal className="relative">
            <VideoCard />
          </Reveal>

          {/* ================= STEPS ================= */}
          <Reveal>
          <div className="flex flex-col gap-4 sm:gap-5 md:gap-[31.67px]">
            {steps.map((step) => (
              <div key={step.number}>
                <div className="group relative overflow-hidden rounded-2xl border border-slate-200 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/20 md:min-h-[118px]">
                  {/* Background image */}
                  <PackageImage
                    src={step.image}
                    alt=""
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105"
                  />

                  {/* Dark gradient so the text stays readable */}
                  <div className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-slate-900/65 to-slate-900/25" />

                  {/* Content */}
                  <div className="relative z-10 flex h-full items-start gap-4 p-4 sm:items-center sm:gap-5 sm:p-5 lg:p-6 md:min-h-[118px]">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/30 bg-white/20 text-sm font-black text-white backdrop-blur-sm transition-colors duration-300 group-hover:bg-white group-hover:text-slate-900 sm:h-12 sm:w-12 sm:text-base">
                      {step.number}
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-white sm:text-lg">
                        {step.title}
                      </h3>
                      <p className="mt-0.5 text-sm leading-6 text-slate-200 sm:text-[15px]">
                        {step.description}
                      </p>
                    </div>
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