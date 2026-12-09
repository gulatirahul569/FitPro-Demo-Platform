"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Package,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import PackageImage from "@/components/packages/PackageImage";

const trustPoints = [
  "Trainer matched to your goals",
  "Training at your home",
  "Personalized plans",
];

// Desktop-only slider (sm and up). Mobile always shows slide 1, as before.
const SLIDE_COUNT = 2;
const SLIDE_DURATION = 6000;

export default function Hero() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setTimeout(
      () => setActive((prev) => (prev + 1) % SLIDE_COUNT),
      SLIDE_DURATION
    );
    return () => clearTimeout(id);
  }, [active]);

  const onSlide2 = active === 1;

  // Slide 2 layer: waits off-screen right, slides in from the right,
  // then exits to the left and silently resets to the right.
  const [prevActive, setPrevActive] = useState(active);
  const [s2, setS2] = useState("wait");

  if (active !== prevActive) {
    setPrevActive(active);
    if (active === 1) {
      setS2("in");
    } else if (s2 === "in") {
      setS2("out");
    }
  }

  useEffect(() => {
    if (s2 !== "out") return;
    const id = setTimeout(
      () => setS2((prev) => (prev === "out" ? "wait" : prev)),
      1600
    );
    return () => clearTimeout(id);
  }, [s2]);

  return (
    <section className="relative isolate min-h-[100svh] overflow-hidden bg-gradient-to-b from-[#dcdfec] via-[#e6e8f2] to-[#f1f2f8] text-slate-900 sm:h-[100svh] sm:min-h-0">

      {/* Background image */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        {/* Slow zoom wrapper (transform only, GPU friendly) */}
        <div className="animate-hero-zoom absolute inset-0 will-change-transform">
          {/* Mobile background */}
          <div className="absolute inset-0 sm:hidden">
            <PackageImage
              src="/images/pexels-33048831.webp"
              alt="Fitness trainer working out"
              sizes="(max-width: 639px) 100vw, 1px"
              quality={90}
              priority
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          </div>

          {/* Desktop background */}
          <div className="absolute inset-0 hidden sm:block">
            <PackageImage
              src="/hero-30-50-branded.webp"
              alt="Personal trainer coaching a client at home"
              sizes="(min-width: 640px) 100vw, 1px"
              quality={90}
              priority
              className="absolute inset-0 h-full w-full object-cover object-[center_40%]"
            />
          </div>
        </div>

        {/* Lavender overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-white/10 to-white/0 sm:bg-gradient-to-r sm:from-black/65 sm:via-black/40 sm:to-black/20" />

        {/* Bottom fade into next section */}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white/40 via-white/20 to-transparent sm:hidden" />
      </div>

      {/* Slide 2 (desktop only): new background + centered text */}
      <div
        aria-hidden={!onSlide2}
        className={`absolute inset-0 z-10 hidden will-change-transform sm:block ${
          s2 === "in"
            ? "translate-x-0 transition-transform duration-[1400ms] ease-in-out"
            : s2 === "out"
            ? "pointer-events-none -translate-x-full transition-transform duration-[1400ms] ease-in-out"
            : "pointer-events-none translate-x-full"
        }`}
      >
        {/* priority = preloaded with the page, so the fade never waits on the network */}
        <PackageImage
          src="/hero-slide2-30-50-branded.webp"
          alt="Personal training session at home"
          sizes="(min-width: 640px) 100vw, 1px"
          quality={90}
          priority
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Dark overlay so white text stays readable */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/45 to-black/65" />

        <div className="relative mx-auto flex h-full max-w-5xl flex-col items-center justify-center px-6 pt-20 text-center">
          <h2 className="text-7xl font-black leading-[0.98] tracking-[-0.04em] text-white md:text-8xl xl:text-[104px]">
            YOUR TRAINER.
            <br />
            YOUR SPACE<span className="text-[#86bb27]">.</span>
          </h2>

          <p className="mt-7 max-w-2xl text-xl leading-8 text-white/90 xl:text-2xl xl:leading-9">
            Certified trainers come to you with a plan built around your goals.
            Book a demo and feel the difference in one session, right at home.
          </p>

          <Link
            href="/book-demo"
            tabIndex={onSlide2 ? 0 : -1}
            className="group relative mt-10 inline-flex items-center justify-center gap-3 overflow-hidden rounded-full bg-[#86bb27] px-9 py-4 text-base font-bold text-white shadow-lg active:scale-[0.98]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 translate-y-full rounded-full bg-white transition-transform duration-500 ease-out group-hover:translate-y-0"
            />
            <span className="relative transition-colors duration-300 group-hover:text-slate-900">
              Book a Demo
            </span>
            <ArrowUpRight
              size={18}
              className="relative transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-slate-900"
            />
          </Link>
        </div>
      </div>

      {/* Hero content (slide 1) */}
      <div className="relative mx-auto flex min-h-[100svh] max-w-full items-start justify-center px-5 pb-28 pt-[max(2.5rem,env(safe-area-inset-top))] sm:h-full sm:min-h-0 sm:items-start sm:justify-start sm:px-6 sm:pb-16 sm:pt-28 lg:px-12 lg:pb-14 lg:pt-24">
        <div
          className={`w-full max-w-2xl sm:max-w-5xl sm:transition-opacity sm:duration-[1200ms] ${
            onSlide2 ? "sm:invisible sm:opacity-0" : "sm:visible sm:opacity-100"
          }`}
        >
          {/* Badge */}
          <div
            className="animate-fade-up mb-10 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3.5 py-2 text-[11px] font-medium text-slate-800 shadow-sm sm:mb-6 sm:px-4 sm:text-sm"
            style={{ animationDelay: "0.1s" }}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#86bb27] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#86bb27]" />
            </span>
            Your Home. Your Health. Our Expertise.
          </div>

          {/* Heading */}
          <h1
            className="animate-fade-up text-[40px] font-black leading-[0.98] tracking-[-0.04em] text-slate-900 sm:text-5xl sm:text-white md:text-6xl lg:text-[64px] xl:text-[82px]"
            style={{ animationDelay: "0.25s" }}
          >
            THE LUXURY OF{" "}
            <br className="sm:hidden" />
            WELLNESS
            <br />
            THE COMFORT OF <span className="text-[#86bb27]">HOME.</span>
          </h1>

          {/* Description */}
          <p
            className="animate-fade-up mt-9 max-w-xl text-[14px] leading-[1.7] text-slate-800 sm:mt-7 sm:text-white/90 sm:text-lg sm:leading-7"
            style={{ animationDelay: "0.4s" }}
          >
            Personalized coaching with a trainer suited to your goals and
            location. Book a demo and experience it at home before you commit.
          </p>

          {/* Buttons */}
          <div
            className="animate-fade-up mt-9 flex flex-col gap-4 sm:mt-9 sm:flex-row sm:gap-3"
            style={{ animationDelay: "0.55s" }}
          >
            <Link
              href="/book-demo"
              className="group relative inline-flex w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-[#86bb27] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#86bb27]/20 transition-all duration-300 hover:-translate-y-1 hover:bg-[#75a522] hover:shadow-xl active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4 sm:hover:translate-y-0 sm:hover:bg-[#86bb27]"
            >
              {/* Shine sweep (mobile only) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[400%] sm:hidden"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 hidden translate-y-full rounded-full bg-white transition-transform duration-500 ease-out group-hover:translate-y-0 sm:block"
              />
              <span className="relative transition-colors duration-300 sm:group-hover:text-slate-900">Book a Demo</span>
              <ArrowRight
                size={18}
                className="relative sm:hidden"
              />
              <ArrowUpRight
                size={18}
                className="relative hidden transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-slate-900 sm:block"
              />
            </Link>

            <Link
              href="/packages"
              className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-slate-300 bg-white/80 px-6 py-3.5 text-sm font-bold text-slate-900 active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4"
            >
              <Package size={18} />
              Explore Packages
            </Link>
          </div>

          {/* Trust points */}
          <div className="mt-10 grid grid-cols-1 gap-4 text-[12px] font-medium text-slate-800 sm:text-white sm:flex sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-3 sm:text-base">
            {trustPoints.map((point, i) => (
              <div
                key={point}
                className="animate-fade-up flex items-center gap-2"
                style={{ animationDelay: `${0.7 + i * 0.12}s` }}
              >
                <CheckCircle2 size={17} className="shrink-0 text-[#86bb27]" />
                {point}
              </div>
            ))}
          </div>

          <p className="sr-only">{BRAND.tagline}</p>
        </div>

        {/* Desktop scroll indicator */}
        <div className="animate-soft-bounce absolute bottom-8 right-8 hidden flex-col items-center gap-2 text-slate-500 sm:text-white/70 lg:flex">
          <span className="text-xs uppercase tracking-widest [writing-mode:vertical-rl]">
            Scroll
          </span>
          <ChevronDown size={18} />
        </div>
      </div>
    </section>
  );
}