"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Clock, Play } from "lucide-react";
import {
  GLASS_CARD_STYLE,
  GLASS_PALETTE,
  MOBILE_CATEGORIES,
  MOBILE_IMAGES,
  doesVideoBelongToTrainer,
} from "./theme";

const FALLBACK_EXERCISES = [
  {
    id: "ex-1",
    title: "Seated Knee Raise",
    trainer: "Neha Sharma",
    duration: "15 Mins",
    category: "yoga-mobility",
    meta: "Neha Sharma • 15 Mins • Yoga & Mobility",
    thumbnail: MOBILE_IMAGES.exercise,
  },
  {
    id: "ex-2",
    title: "Plank Dumbbell Row",
    trainer: "Rahul Sharma",
    duration: "12 Mins",
    category: "muscle-building",
    meta: "Rahul Sharma • 12 Mins • Strength",
    thumbnail: MOBILE_IMAGES.workout,
  },
  {
    id: "ex-3",
    title: "Coach Mobility Flow",
    trainer: "Aman Singh",
    duration: "10 Mins",
    category: "weight-loss",
    meta: "Aman Singh • 10 Mins • Recovery",
    thumbnail: MOBILE_IMAGES.yoga,
  },
];

export default function WorkoutsScreen({
  videos = [],
  trainers = [],
  coachName = "KP Wellora Coach",
  trainerFilterId = "",
  onTrainerFilterChange,
  onStartTimer,
  myTrainerId = "",
  onViewTrainer,
}) {
  const p = GLASS_PALETTE;
  const [selectedCategory, setSelectedCategory] = useState("");
  const [localTrainerId, setLocalTrainerId] = useState("");

  const activeTrainerId =
    onTrainerFilterChange !== undefined ? trainerFilterId : localTrainerId;
  const setActiveTrainerId =
    onTrainerFilterChange !== undefined
      ? onTrainerFilterChange
      : setLocalTrainerId;

  const baseList = useMemo(
    () =>
      videos.length > 0
        ? videos.map((v) => ({
            id: String(v.id),
            title: v.title,
            trainerId: v.trainerId ? String(v.trainerId) : "",
            trainer: v.trainer || coachName,
            category: v.category || "",
            duration: v.duration && v.duration !== "—" ? v.duration : "20 Mins",
            meta: `${v.trainer || coachName} • ${
              v.duration && v.duration !== "—" ? v.duration : "20 Mins"
            } • ${
              v.category ? v.category.replace(/-/g, " ") : "Trainer Video"
            }`,
            thumbnail: v.thumbnail || MOBILE_IMAGES.exercise,
            videoUrl: v.videoUrl || "",
          }))
        : FALLBACK_EXERCISES,
    [videos, coachName]
  );

  const activeTrainerObj = useMemo(
    () =>
      activeTrainerId
        ? trainers.find((t) => String(t.id) === String(activeTrainerId)) || null
        : null,
    [activeTrainerId, trainers]
  );

  const filteredList = useMemo(() => {
    return baseList.filter((ex) => {
      if (selectedCategory && ex.category !== selectedCategory) return false;
      if (activeTrainerObj && !doesVideoBelongToTrainer(activeTrainerObj, ex)) {
        return false;
      }
      return true;
    });
  }, [baseList, selectedCategory, activeTrainerObj]);

  // The trainer picked in the filter, otherwise the one who accepted your booking
  const myTrainer = myTrainerId
    ? trainers.find((t) => String(t.id) === String(myTrainerId))
    : null;
  const about = activeTrainerObj || myTrainer;

  const hero = filteredList[0] || baseList[0];
  const heroCategoryLabel = (hero?.category || "Home • Session")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="space-y-4 pb-4 mobile-anim-in">
      {/* Hero Workout Photo */}
      <div className="relative h-[220px]">
        <Image
          src={hero?.thumbnail || MOBILE_IMAGES.workout}
          alt={hero?.title || "Core Workout"}
          fill
          unoptimized
          className="object-cover"
        />
        <div
          className="absolute inset-0 flex flex-col justify-end p-4"
          style={{
            background: `linear-gradient(180deg, rgba(9,10,12,0.2) 0%, ${p.bg} 98%)`,
          }}
        >
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div
                className="truncate text-xs font-medium"
                style={{ color: p.muted }}
              >
                {hero?.trainer || coachName}
              </div>
              <h1 className="truncate text-xl font-extrabold leading-tight">
                {hero?.title || "Core Workout"}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => onStartTimer(hero)}
              aria-label="Play featured workout"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-lg transition hover:scale-105"
              style={{ background: p.accent, color: p.accentText }}
            >
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            </button>
          </div>
          <div className="mt-2.5 flex gap-2">
            <span
              className="glass-pill inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold"
              style={GLASS_CARD_STYLE}
            >
              <Clock className="h-3.5 w-3.5" /> {hero?.duration || "20 Mins"}
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold"
              style={{ background: p.accent, color: p.accentText }}
            >
              {heroCategoryLabel}
            </span>
          </div>
        </div>
      </div>

      {/* About the trainer */}
      {about && (
        <div className="glass-card mx-4 space-y-2 rounded-[24px] p-4" style={GLASS_CARD_STYLE}>
          <div className="flex items-center gap-3">
            <Image
              src={about.photo || MOBILE_IMAGES.coach}
              alt={about.name}
              width={56}
              height={56}
              unoptimized
              className="h-14 w-14 shrink-0 rounded-2xl object-cover"
            />
            <div className="min-w-0">
              {about === myTrainer && (
                <div className="text-xs font-bold" style={{ color: p.accent }}>Your trainer</div>
              )}
              <div className="truncate text-base font-bold">{about.name}</div>
              <div className="text-xs" style={{ color: p.muted }}>
                {[about.specialization, about.experience].filter(Boolean).join(", ")}
              </div>
            </div>
          </div>
          {(about.bio || about.description) && (
            <p className="line-clamp-3 text-xs" style={{ color: p.muted }}>
              {about.bio || about.description}
            </p>
          )}
          <div className="flex gap-2 text-xs font-bold">
            <button type="button" onClick={() => onViewTrainer?.(about)} className="flex-1 rounded-full py-2" style={{ background: p.accent, color: p.accentText }}>
              View profile
            </button>
            {about !== activeTrainerObj && (
              <button type="button" onClick={() => setActiveTrainerId(String(about.id))} className="flex-1 rounded-full border py-2" style={{ borderColor: p.border }}>
                Watch videos
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category & Trainer Filters */}
      <div className="space-y-2 px-4">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {MOBILE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id || "all"}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition"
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

        {trainers.length > 0 && (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveTrainerId("")}
              className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition"
              style={{
                background: !activeTrainerId
                  ? "rgba(255,255,255,0.16)"
                  : "rgba(255,255,255,0.04)",
                color: !activeTrainerId ? p.accent : p.muted,
                borderColor: !activeTrainerId ? p.accent : p.border,
              }}
            >
              All Trainers
            </button>
            {trainers.map((t) => {
              const tid = String(t.id);
              const active = String(activeTrainerId) === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setActiveTrainerId(active ? "" : tid)}
                  className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition"
                  style={{
                    background: active
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(255,255,255,0.04)",
                    color: active ? p.accent : p.muted,
                    borderColor: active ? p.accent : p.border,
                  }}
                >
                  {t.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* List of Exercises Glass Panel */}
      <div className="px-4">
        <div
          className="glass-card space-y-3 rounded-[24px] p-4"
          style={GLASS_CARD_STYLE}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-base font-bold">
                {activeTrainerObj
                  ? `${activeTrainerObj.name}'s Workouts`
                  : "List of Exercise"}
              </div>
              <div className="text-xs" style={{ color: p.muted }}>
                {filteredList.length} workout
                {filteredList.length === 1 ? "" : "s"} • Tap any to start timer
                or watch
              </div>
            </div>
            {(selectedCategory || activeTrainerId) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("");
                  setActiveTrainerId("");
                }}
                className="text-xs font-semibold"
                style={{ color: p.accent }}
              >
                Reset
              </button>
            )}
          </div>

          {filteredList.length === 0 ? (
            <div
              className="space-y-2 rounded-2xl border p-4 text-center text-xs"
              style={{
                background: "rgba(255,255,255,0.04)",
                borderColor: p.border,
                color: p.muted,
              }}
            >
              <div>No videos match this filter yet.</div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("");
                  setActiveTrainerId("");
                }}
                className="rounded-full px-3 py-1.5 text-xs font-bold"
                style={{ background: p.accent, color: p.accentText }}
              >
                Show All Videos
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredList.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onStartTimer(ex)}
                  className="flex w-full items-center gap-3 rounded-2xl border p-2 text-left transition hover:bg-white/10"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    borderColor: p.border,
                  }}
                >
                  <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl">
                    <Image
                      src={ex.thumbnail}
                      alt={ex.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 text-white">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 backdrop-blur">
                        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                      </span>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{ex.title}</div>
                    <div
                      className="mt-0.5 truncate text-xs"
                      style={{ color: p.muted }}
                    >
                      {ex.meta}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
