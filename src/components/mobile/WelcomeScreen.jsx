"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { GLASS_PALETTE, MOBILE_IMAGES } from "./theme";
import { formatPrice } from "@/lib/packages";

const ONBOARDING_SLIDES = [
  {
    eyebrow: "Welcome",
    title: "Get Stronger Every Day",
    body: "Personalized home workouts, certified coaches & BMI tracking — all in one app.",
    image: MOBILE_IMAGES.welcome,
  },
  {
    eyebrow: "Home Coaching",
    title: "Train With Matched Coaches",
    body: "Book a 1-on-1 trial session at your home and get matched with a verified trainer near you.",
    image: MOBILE_IMAGES.exercise,
  },
  {
    eyebrow: "Daily Progress",
    title: "Track BMI & Weekly Goals",
    body: "Follow guided workouts with a live timer, manage your schedule, and track weekly calories.",
    image: MOBILE_IMAGES.workout,
  },
];

export default function WelcomeScreen({
  lowestDemoPrice = 399,
  onStartTraining,
  onOpenBook,
}) {
  const p = GLASS_PALETTE;
  const [slideIdx, setSlideIdx] = useState(0);
  const slide = ONBOARDING_SLIDES[slideIdx] || ONBOARDING_SLIDES[0];
  const isLast = slideIdx === ONBOARDING_SLIDES.length - 1;

  const handlePrimaryNext = () => {
    if (!isLast) {
      setSlideIdx((i) => i + 1);
    } else {
      onStartTraining();
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col justify-end mobile-anim-in">
      {/* Full-bleed background photo with top-to-bottom dark fade */}
      <div className="absolute inset-x-0 top-0 h-[62dvh]">
        <Image
          key={slide.image}
          src={slide.image}
          alt={slide.title}
          fill
          unoptimized
          priority
          className="object-cover object-top"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(9,10,12,0.45) 0%, rgba(9,10,12,0.08) 45%, ${p.bg} 96%)`,
          }}
        />
      </div>

      {/* Floating Brand Pill + Skip */}
      <div className="relative z-10 mt-5 mb-auto flex items-center justify-between px-4">
        <span className="w-12" />
        <div
          className="glass-pill flex items-center gap-1.5 rounded-full border px-3.5 py-1"
          style={{
            background: "rgba(15,17,20,0.55)",
            borderColor: p.border,
          }}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: p.accent }}
          />
          <span className="text-xs font-extrabold tracking-widest text-white">
            KP WELLORA
          </span>
        </div>
        <button
          type="button"
          onClick={onStartTraining}
          className="glass-pill rounded-full border px-3 py-1 text-xs font-semibold text-white/85"
          style={{
            background: "rgba(15,17,20,0.5)",
            borderColor: p.border,
          }}
        >
          Skip
        </button>
      </div>

      {/* Frosted Glass Bottom Onboarding Card */}
      <div
        className="glass-card relative z-10 mx-3 mb-6 space-y-3 rounded-[28px] p-5 text-center"
        style={{
          background: "rgba(20, 22, 26, 0.72)",
          border: `1px solid ${p.border}`,
        }}
      >
        <div className="text-xs font-medium" style={{ color: p.muted }}>
          {slide.eyebrow}
        </div>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight">
          {slide.title}
        </h1>
        <p className="text-xs leading-relaxed" style={{ color: p.muted }}>
          {slide.body}
        </p>

        {/* Interactive 3-Slide Dots */}
        <div className="flex justify-center gap-2 py-0.5">
          {ONBOARDING_SLIDES.map((s, idx) => {
            const active = idx === slideIdx;
            return (
              <button
                key={s.eyebrow}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  active ? "w-5" : "w-1.5 bg-white/25"
                }`}
                style={active ? { background: p.accent } : undefined}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenBook}
          className="w-full rounded-full border py-2.5 text-xs font-semibold transition hover:bg-white/10"
          style={{
            background: "rgba(255,255,255,0.06)",
            borderColor: p.border,
            color: p.text,
          }}
        >
          Book {formatPrice(lowestDemoPrice)} Trial Demo
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onStartTraining}
            className="flex-1 rounded-full py-3 text-xs font-extrabold transition hover:opacity-95"
            style={{ background: p.accent, color: p.accentText }}
          >
            Start Training
          </button>
          <button
            type="button"
            onClick={handlePrimaryNext}
            aria-label={isLast ? "Enter app" : "Next slide"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:opacity-95"
            style={{ background: p.accent, color: p.accentText }}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
