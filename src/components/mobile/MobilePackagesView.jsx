"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, ChevronLeft, Sparkles } from "lucide-react";
import { formatPrice } from "@/lib/packages";
import { GLASS_CARD_STYLE, GLASS_PALETTE } from "./theme";
import MobileBottomNav from "./MobileBottomNav";

export default function MobilePackagesView({
  demoPackages = [],
  mainPackages = [],
}) {
  const p = GLASS_PALETTE;
  const [tab, setTab] = useState("demo");

  const list = tab === "demo" ? demoPackages : mainPackages;

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-x-clip pb-24 md:hidden"
      style={{
        background: `radial-gradient(circle at 80% 10%, rgba(255,255,255,0.06), transparent 45%), ${p.bg}`,
        color: p.text,
      }}
    >
      <div
        className="pointer-events-none fixed -top-12 -right-14 h-64 w-64 rounded-full opacity-35 blur-3xl"
        style={{ background: p.orb1 }}
      />
      <div
        className="pointer-events-none fixed top-72 -left-16 h-60 w-60 rounded-full opacity-25 blur-3xl"
        style={{ background: p.orb2 }}
      />

      <div className="relative z-10 space-y-4 px-4 pt-4 mobile-anim-in">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Link
              href="/?tab=home"
              aria-label="Back to Home"
              className="glass-pill flex h-9 w-9 items-center justify-center rounded-full"
              style={GLASS_CARD_STYLE}
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-lg font-extrabold leading-tight">
                Training Packages
              </h1>
              <p className="text-xs" style={{ color: p.muted }}>
                At-home 1-on-1 plans tailored to your goals
              </p>
            </div>
          </div>
          <Link
            href="/trainers"
            className="glass-pill rounded-full border px-3 py-1.5 text-xs font-bold"
            style={{
              background: "rgba(255,255,255,0.08)",
              borderColor: p.border,
              color: p.accent,
            }}
          >
            Trainers
          </Link>
        </div>

        {/* Segment Switcher */}
        <div
          className="glass-card grid grid-cols-2 gap-1.5 rounded-2xl p-1"
          style={GLASS_CARD_STYLE}
        >
          <button
            type="button"
            onClick={() => setTab("demo")}
            className="rounded-xl py-2.5 text-xs font-extrabold transition"
            style={{
              background: tab === "demo" ? p.accent : "transparent",
              color: tab === "demo" ? p.accentText : p.muted,
            }}
          >
            Demo Trials ({demoPackages.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("main")}
            className="rounded-xl py-2.5 text-xs font-extrabold transition"
            style={{
              background: tab === "main" ? p.accent : "transparent",
              color: tab === "main" ? p.accentText : p.muted,
            }}
          >
            Full Programs ({mainPackages.length})
          </button>
        </div>

        {/* Package Cards */}
        <div className="space-y-3">
          {list.map((pk, idx) => {
            const features = Array.isArray(pk.benefits)
              ? pk.benefits
              : Array.isArray(pk.features)
                ? pk.features
                : Array.isArray(pk.includes)
                  ? pk.includes
                  : [];
            return (
              <div
                key={pk.slug || pk._id || idx}
                className="glass-card space-y-3 rounded-[24px] p-4"
                style={{
                  background:
                    idx === 0
                      ? "linear-gradient(135deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.04) 100%)"
                      : p.glass,
                  border: `1px solid ${p.border}`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    {pk.badge && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                        style={{ background: p.accentSoft, color: p.accent }}
                      >
                        <Sparkles className="h-3 w-3" />
                        {pk.badge}
                      </span>
                    )}
                    <h2 className="text-base font-extrabold leading-tight">
                      {pk.name}
                    </h2>
                    <div className="text-xs" style={{ color: p.muted }}>
                      {pk.sessions || "Guided In-Home Session"}
                      {pk.duration ? ` • ${pk.duration}` : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-black tabular-nums">
                      {formatPrice(pk.price)}
                    </div>
                    {pk.originalPrice && pk.originalPrice > pk.price && (
                      <div
                        className="text-[11px] line-through"
                        style={{ color: p.muted }}
                      >
                        {formatPrice(pk.originalPrice)}
                      </div>
                    )}
                  </div>
                </div>

                {pk.description && (
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: p.muted }}
                  >
                    {pk.description}
                  </p>
                )}

                {features.length > 0 && (
                  <ul className="space-y-1.5">
                    {features.slice(0, 4).map((feat, fIdx) => (
                      <li
                        key={fIdx}
                        className="flex items-start gap-2 text-xs"
                        style={{ color: p.text }}
                      >
                        <span
                          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                          style={{
                            background: p.accentSoft,
                            color: p.accent,
                          }}
                        >
                          <Check className="h-2.5 w-2.5" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <Link
                  href={`/book-demo?package=${encodeURIComponent(pk.slug || "")}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full py-3 text-xs font-extrabold transition hover:opacity-95"
                  style={{ background: p.accent, color: p.accentText }}
                >
                  Book {pk.type === "demo" ? "Demo" : "This Plan"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      <MobileBottomNav activeTab="home" />
    </div>
  );
}
