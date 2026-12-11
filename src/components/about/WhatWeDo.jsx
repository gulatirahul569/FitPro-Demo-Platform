"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarCheck,
  ClipboardList,
  Home,
  PhoneCall,
  Volume2,
  VolumeX,
} from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import { BRAND } from "@/lib/brand";
import PackageImage from "@/components/packages/PackageImage";
import { OrbitRing } from "@/components/ui/Decor";

const YOUTUBE_URL = "https://www.youtube.com/watch?v=DDjHjKqrjok";

function getYouTubeId(url) {
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{6,})/
  );
  return match ? match[1] : null;
}

const services = [
  {
    number: "01",
    icon: ClipboardList,
    title: "Demo request handling",
    description:
      "Share your goals, location, and preferred time slots. Our team begins the coordination process.",
    image: "/images/pexels-3757374.webp",
    imagePosition: "object-[70%_25%]",
  },
  {
    number: "02",
    icon: PhoneCall,
    title: "Availability coordination",
    description:
      "We check suitable trainer availability near your location and contact you with options.",
    image: "/images/pexels-3184291.webp",
    imagePosition: "object-[center_30%]",
  },
  {
    number: "03",
    icon: CalendarCheck,
    title: "Demo scheduling",
    description:
      "Once you and a suitable trainer agree on a time, the demo appointment can be confirmed.",
    image: "/trainers-hero-branded.webp",
    imagePosition: "object-[70%_20%]",
  },
  {
    number: "04",
    icon: Home,
    title: "In-home demo support",
    description:
      "The assigned trainer visits your home, and our team supports you through onboarding.",
    image: "/17.webp",
    imagePosition: "object-[center_22%]",
  },
];

function LaptopVideoCard() {
  const videoId = getYouTubeId(YOUTUBE_URL);

  const cardRef = useRef(null);
  const iframeRef = useRef(null);
  const iframeReady = useRef(false);
  const inViewRef = useRef(false);

  const [started, setStarted] = useState(false);
  const [inView, setInView] = useState(false);
  const [muted, setMuted] = useState(true);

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

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.intersectionRatio >= 0.45;
        inViewRef.current = visible;
        setInView(visible);
        if (visible) setStarted(true);
      },
      { threshold: [0, 0.45, 1] }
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
    <div ref={cardRef} className="group relative w-full">
      {/* Ambient glow behind the laptop */}
      <div className="pointer-events-none absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-wellness/15 via-slate-300/20 to-slate-500/20 opacity-80 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />

      <div className="relative mx-auto w-full">
        {/* ===== LAPTOP LID & DISPLAY ===== */}
        <div className="mx-auto w-[92%] rounded-t-[1.25rem] bg-gradient-to-b from-slate-400 via-slate-700 to-slate-900 p-[3px] shadow-2xl shadow-slate-900/25 sm:rounded-t-[1.5rem]">
          <div className="rounded-t-[1.1rem] bg-black px-2.5 pb-2.5 pt-2 sm:rounded-t-[1.35rem] sm:px-3.5 sm:pb-3 sm:pt-2.5">
            {/* Top bezel: dots + webcam + mute control */}
            <div className="mb-1.5 flex items-center justify-between px-1 sm:mb-2">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500/70" />
                <span className="h-2 w-2 rounded-full bg-amber-400/70" />
                <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
              </div>

              {/* Laptop notch / webcam */}
              <div
                aria-hidden="true"
                className="flex h-3.5 w-14 items-center justify-center rounded-full bg-zinc-950 ring-1 ring-white/10"
              >
                <span className="flex h-2 w-2 items-center justify-center rounded-full bg-slate-900 ring-1 ring-indigo-950/80">
                  <span className="h-1 w-1 rounded-full bg-emerald-400/70" />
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

            {/* 16:9 Widescreen Video Viewport */}
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black ring-1 ring-white/10">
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
                  title="KP WELLORA demo overview video"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  onLoad={() => {
                    iframeReady.current = true;
                    if (!inViewRef.current) sendCommand("pauseVideo");
                  }}
                />
              )}

              {/* Subtle glass highlight */}
              <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-tr from-white/5 via-transparent to-white/10" />
            </div>
          </div>
        </div>

        {/* ===== HINGE & ALUMINUM DECK ===== */}
        <div className="mx-auto h-1.5 w-[92%] bg-gradient-to-b from-slate-950 via-slate-800 to-slate-700" />
        <div className="relative mx-auto h-3.5 w-full rounded-b-xl bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 shadow-[0_14px_30px_-8px_rgba(15,23,42,0.35)] sm:h-4">
          <div className="mx-auto h-1.5 w-16 rounded-b-md border-t border-slate-500/30 bg-slate-400/90 sm:w-20" />
        </div>
      </div>
    </div>
  );
}

export default function WhatWeDo() {
  return (
    <section className="relative overflow-hidden bg-white px-6 py-8 sm:py-8 md:px-8 lg:px-12">
      {/* Rotating orbit in the empty space beside the heading (xl screens only) */}
      <OrbitRing className="right-[6%] top-4 hidden xl:block" />

      <div className="relative z-10 mx-auto max-w-full">
        {/* ================= HEADING: FULL WIDTH ================= */}
        <Reveal>
          <div className="max-w-3xl">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.22em] text-gray-500 sm:text-xs">
              Our Service
            </p>

            <h2 className="text-3xl font-black leading-[1.05] tracking-tight text-black sm:text-4xl md:text-5xl">
              From your request
              <br />
              <span className="bg-gradient-to-r from-gray-600 to-gray-500 bg-clip-text text-transparent">
                to your home demo.
              </span>
            </h2>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-gray-600 sm:text-base">
              {BRAND.name} coordinates in-home fitness demos based on your
              goals, location, and preferred timings.
            </p>
          </div>
        </Reveal>

        {/* ================= MAIN GRID: LAPTOP LEFT + 4 CARDS RIGHT ================= */}
        <div className="mt-10 grid grid-cols-1 items-center gap-8 sm:mt-12 lg:grid-cols-2 lg:gap-12">
          {/* LEFT: LAPTOP VIDEO MOCKUP */}
          <Reveal>
            <LaptopVideoCard />
          </Reveal>

          {/* RIGHT: FOUR SERVICE CARDS WITH MERGED IMAGES */}
          <div className="flex w-full flex-col gap-3.5">
            {services.map((service, index) => {
              const Icon = service.icon;

              return (
                <Reveal key={service.number} delay={index * 70}>
                  <div className="group relative flex w-full flex-col-reverse items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/20 sm:flex-row md:min-h-[116px]">
                    {/* Text Content */}
                    <div className="relative z-10 flex flex-1 items-center gap-3.5 p-4 pt-2 sm:gap-4 sm:p-5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white backdrop-blur-sm transition-colors duration-300 group-hover:border-wellness group-hover:bg-wellness sm:h-11 sm:w-11">
                        <Icon size={19} />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-200">
                            {service.number}
                          </span>

                          <h3 className="text-base font-bold text-white drop-shadow-sm">
                            {service.title}
                          </h3>
                        </div>

                        <p className="mt-1 text-xs leading-5 text-slate-200 drop-shadow-sm sm:text-sm sm:leading-6">
                          {service.description}
                        </p>
                      </div>
                    </div>

                    {/* Merged Photo Panel: top banner on mobile, right-merged on sm+ */}
                    <div className="relative h-32 w-full shrink-0 overflow-hidden sm:-ml-16 sm:h-auto sm:w-48 md:w-52">
                      <PackageImage
                        src={service.image}
                        alt={service.title}
                        sizes="(min-width: 768px) 208px, (min-width: 640px) 192px, 100vw"
                        loading="eager"
                        className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${service.imagePosition}`}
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
                </Reveal>
              );
            })}
          </div>
        </div>

        {/* ================= FULL-WIDTH CAUTION ================= */}
        <Reveal delay={120}>
          <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/5 sm:mt-12 sm:p-8">
            <h3 className="text-lg font-bold text-gray-900 sm:text-xl">
              Important: a request is not a confirmed booking
            </h3>

            <p className="mt-3 max-w-4xl text-sm leading-7 text-gray-600 sm:text-base">
              Submitting a demo request does not confirm a demo. A demo is
              confirmed only after a suitable trainer and time are agreed
              between you and our team and, where applicable, the demo booking
              fee is completed.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-sm font-bold text-gray-900">
                  Request received
                </p>

                <p className="mt-1 text-xs leading-5 text-gray-500">
                  Your details and preferred slots are recorded.
                </p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-sm font-bold text-gray-900">
                  Team follows up
                </p>

                <p className="mt-1 text-xs leading-5 text-gray-500">
                  We contact you to check availability and options.
                </p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-sm font-bold text-gray-900">
                  Demo confirmed
                </p>

                <p className="mt-1 text-xs leading-5 text-gray-500">
                  Only after the time and requirements are agreed.
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}