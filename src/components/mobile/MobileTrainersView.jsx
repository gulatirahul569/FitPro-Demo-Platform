"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  MapPin,
  Search,
  Star,
  Video,
  X,
} from "lucide-react";
import { videos as mockVideos } from "@/data/videos";
import { DEMO_PACKAGES } from "@/lib/packages";
import {
  GLASS_CARD_STYLE,
  GLASS_PALETTE,
  MOBILE_CATEGORIES,
  MOBILE_IMAGES,
  doesVideoBelongToTrainer,
  isPlaceholderTrainerName,
} from "./theme";
import MobileBottomNav from "./MobileBottomNav";
import MobileModals from "./MobileModals";

function TrainerThumb({ src, name }) {
  const p = GLASS_PALETTE;
  const [failed, setFailed] = useState(false);
  const initial = String(name || "C").trim().slice(0, 1).toUpperCase();

  if (src && !failed) {
    return (
      <Image
        key={src}
        src={src}
        alt={name}
        width={64}
        height={64}
        unoptimized
        onError={() => setFailed(true)}
        className="h-16 w-16 shrink-0 rounded-2xl border object-cover"
        style={{ borderColor: p.border }}
      />
    );
  }

  return (
    <div
      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border text-lg font-extrabold"
      style={{
        background: p.accentSoft,
        color: p.accent,
        borderColor: p.border,
      }}
    >
      {initial}
    </div>
  );
}

export default function MobileTrainersView({
  allTrainers = [],
  filteredTrainers = [],
  query = "",
  onQueryChange,
  category = "",
  onCategoryChange,
  onClearFilters,
}) {
  const p = GLASS_PALETTE;
  const [dbVideos, setDbVideos] = useState([]);
  const [modal, setModal] = useState(null);
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [activeExercise, setActiveExercise] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/videos/public")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.videos)) {
          setDbVideos(data.videos);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const allVideos = useMemo(() => {
    const cleanDb = dbVideos
      .filter((v) => v?.title && !isPlaceholderTrainerName(v.title))
      .map((v, idx) => ({
        ...v,
        id: String(v.id || `db-v-${idx}`),
        trainerId: v.trainerId ? String(v.trainerId) : "",
        trainer: isPlaceholderTrainerName(v.trainer)
          ? "Coach Neha"
          : v.trainer,
      }));
    return [
      ...mockVideos.map((v) => ({
        ...v,
        id: String(v.id),
        trainerId: String(v.trainerId),
      })),
      ...cleanDb,
    ];
  }, [dbVideos]);

  const visibleTrainers = useMemo(() => {
    const source = filteredTrainers.length > 0 || query || category
      ? filteredTrainers
      : allTrainers;
    return source
      .filter((t) => !isPlaceholderTrainerName(t.name))
      .map((t) => ({ ...t, id: String(t.id) }));
  }, [filteredTrainers, allTrainers, query, category]);

  const trainerVideos = useMemo(() => {
    if (!selectedTrainer) return [];
    return allVideos.filter((v) =>
      doesVideoBelongToTrainer(selectedTrainer, v)
    );
  }, [selectedTrainer, allVideos]);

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

      <div className="relative z-10 space-y-3.5 px-4 pt-4 mobile-anim-in">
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
                Certified Trainers
              </h1>
              <p className="text-xs" style={{ color: p.muted }}>
                {visibleTrainers.length} coaches available
              </p>
            </div>
          </div>
          <Link
            href="/packages"
            className="glass-pill rounded-full border px-3 py-1.5 text-xs font-bold"
            style={{
              background: "rgba(255,255,255,0.08)",
              borderColor: p.border,
              color: p.accent,
            }}
          >
            Packages
          </Link>
        </div>

        {/* Search */}
        <div
          className="glass-card flex items-center gap-2 rounded-2xl px-3 py-2.5"
          style={GLASS_CARD_STYLE}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: p.muted }} />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange?.(e.target.value)}
            placeholder="Search trainer, goal or city..."
            className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-zinc-500"
            style={{ color: p.text }}
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange?.("")}
              aria-label="Clear search"
            >
              <X className="h-4 w-4" style={{ color: p.muted }} />
            </button>
          )}
        </div>

        {/* Goal Filters */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {MOBILE_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id || "all"}
                type="button"
                onClick={() => onCategoryChange?.(cat.id)}
                className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition"
                style={{
                  background: active ? p.accent : "rgba(255,255,255,0.06)",
                  color: active ? p.accentText : p.text,
                  borderColor: active ? p.accent : p.border,
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Trainers List */}
        {visibleTrainers.length === 0 ? (
          <div
            className="glass-card space-y-2.5 rounded-[24px] p-6 text-center"
            style={GLASS_CARD_STYLE}
          >
            <div className="text-sm font-bold">No trainers found</div>
            <p className="text-xs" style={{ color: p.muted }}>
              Try another search term or fitness goal.
            </p>
            <button
              type="button"
              onClick={() => onClearFilters?.()}
              className="rounded-full px-4 py-2 text-xs font-extrabold"
              style={{ background: p.accent, color: p.accentText }}
            >
              Show All Trainers
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleTrainers.map((t) => {
              const count = allVideos.filter((v) =>
                doesVideoBelongToTrainer(t, v)
              ).length;
              return (
                <div
                  key={t.id}
                  className="glass-card space-y-3 rounded-[22px] p-3.5"
                  style={GLASS_CARD_STYLE}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTrainer(t);
                      setModal("trainer");
                    }}
                    className="flex w-full items-center gap-3 text-left"
                  >
                    <TrainerThumb
                      src={t.photo || t.profileImage || MOBILE_IMAGES.coach}
                      name={t.name}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="truncate text-sm font-extrabold">
                          {t.name}
                        </div>
                        <span
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={{ background: p.accentSoft, color: p.accent }}
                        >
                          <Star className="h-3 w-3 fill-current" />
                          {Number(t.rating || 4.9).toFixed(1)}
                        </span>
                      </div>
                      <div
                        className="truncate text-xs"
                        style={{ color: p.muted }}
                      >
                        {t.specialization || "Personal Training"}
                        {t.experience ? ` • ${t.experience}` : ""}
                      </div>
                      <div className="flex items-center gap-3 text-[11px]" style={{ color: p.muted }}>
                        {t.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {t.location}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1" style={{ color: p.accent }}>
                          <Video className="h-3 w-3" />
                          {count} {count === 1 ? "video" : "videos"}
                        </span>
                      </div>
                    </div>
                  </button>

                  {t.description && (
                    <p
                      className="line-clamp-2 text-xs leading-relaxed"
                      style={{ color: p.muted }}
                    >
                      {t.description}
                    </p>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTrainer(t);
                        setModal("trainer");
                      }}
                      className="flex-1 rounded-full border py-2 text-xs font-bold transition hover:bg-white/10"
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        borderColor: p.border,
                      }}
                    >
                      Profile &amp; Videos
                    </button>
                    <Link
                      href="/book-demo"
                      className="flex-1 rounded-full py-2 text-center text-xs font-extrabold transition hover:opacity-95"
                      style={{ background: p.accent, color: p.accentText }}
                    >
                      Book Demo
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <MobileBottomNav activeTab="home" />

      <MobileModals
        key={`${modal || "closed"}-${activeExercise?.title || ""}-${selectedTrainer?.id || ""}`}
        modal={modal}
        activeExercise={activeExercise}
        onClose={() => setModal(null)}
        selectedTrainer={selectedTrainer}
        trainerVideos={trainerVideos}
        onStartTimer={(ex) => {
          setActiveExercise(ex);
          setModal("timer");
        }}
        onOpenBookModal={() => setModal("book")}
        packages={DEMO_PACKAGES}
      />
    </div>
  );
}
