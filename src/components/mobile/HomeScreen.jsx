"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Bell,
  CircleHelp,
  Clock,
  Flame,
  Heart,
  MessageCircle,
  Play,
  Star,
} from "lucide-react";
import {
  GLASS_CARD_STYLE,
  GLASS_PALETTE,
  MOBILE_IMAGES,
  doesVideoBelongToTrainer,
  formatMinutesAsHours,
  getBmiMetrics,
} from "./theme";

function AvatarImage({ src, name, sizeClass = "h-10 w-10", sizePx = 40 }) {
  const p = GLASS_PALETTE;
  const [failed, setFailed] = useState(false);
  const initial = String(name || "K")
    .trim()
    .slice(0, 1)
    .toUpperCase();

  if (src && !failed) {
    return (
      <Image
        key={src}
        src={src}
        alt={name || "Profile"}
        width={sizePx}
        height={sizePx}
        unoptimized
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border object-cover`}
        style={{ borderColor: p.border }}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full border text-sm font-extrabold`}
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

export default function HomeScreen({
  userName = "Guest Athlete",
  userPhoto = "",
  fitness,
  assignedTrainer = null,
  trainers = [],
  videos = [],
  featuredWorkout,
  nextBooking,
  unreadCount = 0,
  notificationsDismissed = false,
  onNavigate,
  onOpenModal,
  onSelectTrainer,
  onToggleReminder,
}) {
  const p = GLASS_PALETTE;
  const bmi = getBmiMetrics(fitness.heightCm, fitness.weightKg);

  const doneCount = (fitness.checklist || []).filter((x) => x.done).length;
  const totalCount = Math.max(1, (fitness.checklist || []).length);
  // Calories burned against this week's target
  const goalPct = Math.min(
    100,
    Math.round(((fitness.activeCalories || 0) / (fitness.weeklyGoalCalories || 1)) * 100)
  );
  const arcLen = 157;
  const dashOffset = arcLen - (arcLen * goalPct) / 100;

  const assignedName = assignedTrainer?.name || "";

  const bookingTrainerLabel = nextBooking?.trainerName || "Awaiting trainer";

  return (
    <div className="space-y-3.5 px-4 pb-4 mobile-anim-in">
      {/* Greeting Header */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <AvatarImage src={userPhoto} name={userName} sizeClass="h-10 w-10" sizePx={40} />
          <div>
            <div className="text-xs" style={{ color: p.muted }}>
              Welcome back
            </div>
            <div className="text-base font-bold leading-tight">{userName}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("kpwellora:open-guide"))}
          aria-label="Show app guide"
          className="glass-pill ml-auto mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={GLASS_CARD_STYLE}
        >
          <CircleHelp className="h-4 w-4" />
        </button>

        <button
          type="button"
          data-guide="h-bell"
          onClick={() => onOpenModal("notifications")}
          aria-label="Notifications"
          className="glass-pill relative flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10"
          style={GLASS_CARD_STYLE}
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span
              className="absolute top-2 right-2.5 h-2 w-2 rounded-full"
              style={{ background: p.accent }}
            />
          )}
        </button>
      </div>

      {/* Smoked Glass Hero Stat Card with Semi-Circular SVG Gauge */}
      <button
        type="button"
        data-guide="h-goal"
        onClick={() => onNavigate("bmi")}
        className="glass-card flex w-full items-center justify-between gap-2 rounded-[24px] p-4 text-left transition hover:brightness-110"
        style={{
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.04) 100%)",
          border: `1px solid ${p.border}`,
        }}
      >
        <div className="space-y-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{
              background: p.accentSoft,
              color: p.accent,
              border: `1px solid ${p.border}`,
            }}
          >
            <Flame className="h-3.5 w-3.5" /> Weekly Goal
          </span>
          <div className="text-xs font-medium" style={{ color: p.muted }}>
            Estimated calories, goal {Number(fitness.weeklyGoalCalories || 0).toLocaleString("en-IN")}
          </div>
          <div className="text-xs font-bold" style={{ color: p.accent }}>
            BMI {bmi.val} ({bmi.tag}) →
          </div>
        </div>

        <div className="relative flex h-[66px] w-[114px] shrink-0 flex-col items-center justify-end">
          <svg className="h-[66px] w-[114px]" viewBox="0 0 120 68">
            <path
              d="M 10 60 A 50 50 0 0 1 110 60"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M 10 60 A 50 50 0 0 1 110 60"
              fill="none"
              stroke={p.accent}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={arcLen}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute bottom-0 text-center">
            <span className="text-lg font-black tabular-nums leading-none">
              {Number(fitness.activeCalories || 0).toLocaleString("en-IN")}
            </span>{" "}
            <span className="text-xs font-semibold" style={{ color: p.muted }}>
              kcal
            </span>
          </div>
        </div>
      </button>

      {/* 2 Glass Metric Cards */}
      <div data-guide="h-stats" className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate("bmi")}
          className="glass-card space-y-2 rounded-[22px] p-3.5 text-left transition hover:bg-white/10"
          style={GLASS_CARD_STYLE}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: p.muted }}>
              BMI Score
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full"
              style={{ background: p.accentSoft, color: p.accent }}
            >
              <Heart className="h-4 w-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-extrabold tabular-nums">
              {bmi.val}
            </span>
            <span className="text-xs" style={{ color: p.muted }}>
              {bmi.tag}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("schedule")}
          className="glass-card space-y-2 rounded-[22px] p-3.5 text-left transition hover:bg-white/10"
          style={GLASS_CARD_STYLE}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: p.muted }}>
              Workout Time
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full"
              style={{ background: p.accentSoft, color: p.accent }}
            >
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-extrabold tabular-nums">
              {formatMinutesAsHours(fitness.workoutMinutes)}
            </span>
            <span className="text-xs" style={{ color: p.muted }}>
              wk
            </span>
          </div>
        </button>
      </div>

      {/* Trainers Section: Optional Assigned Banner + Scrollable Directory Strip */}
      <div data-guide="h-trainers" className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">
            Trainers{trainers.length > 0 ? ` (${trainers.length})` : ""}
          </span>
          <div className="flex items-center gap-3">
            <Link
              href="/trainers"
              className="text-xs font-medium"
              style={{ color: p.muted }}
            >
              See All
            </Link>
            <button
              type="button"
              onClick={() => onOpenModal("book")}
              className="text-xs font-semibold"
              style={{ color: p.accent }}
            >
              Book Demo
            </button>
          </div>
        </div>

        {assignedTrainer && (
          <div
            className="glass-card flex items-center justify-between gap-2 rounded-[20px] p-2.5"
            style={{
              background: "rgba(255,255,255,0.08)",
              border: `1px solid ${p.border}`,
            }}
          >
            <button
              type="button"
              onClick={() => onSelectTrainer?.(assignedTrainer)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <AvatarImage
                src={assignedTrainer.photo || MOBILE_IMAGES.coach}
                name={assignedName}
                sizeClass="h-10 w-10"
                sizePx={40}
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold">{assignedName}</div>
                <div className="truncate text-[11px]" style={{ color: p.muted }}>
                  {assignedTrainer.specialization || "Your Plan"} • Assigned
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal("chat")}
              aria-label="Chat with Coach"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition hover:scale-105"
              style={{ background: p.accent, color: p.accentText }}
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
          {(trainers.length > 0
            ? trainers
            : [
                {
                  id: "coach-neha",
                  name: "Neha Sharma",
                  specialization: "Yoga & Mobility",
                  rating: 5.0,
                  photo: MOBILE_IMAGES.coach,
                },
              ]
          ).map((t) => {
            const tVideos = videos.filter((v) =>
              doesVideoBelongToTrainer(t, v)
            );
            return (
              <button
                key={t.id || t.name}
                type="button"
                onClick={() => onSelectTrainer?.(t)}
                className="glass-card w-[148px] shrink-0 space-y-2 rounded-[20px] p-2.5 text-left transition hover:bg-white/10"
                style={GLASS_CARD_STYLE}
              >
                <div className="flex items-center justify-between gap-2">
                  <AvatarImage
                    src={t.photo || MOBILE_IMAGES.coach}
                    name={t.name}
                    sizeClass="h-10 w-10"
                    sizePx={40}
                  />
                  <span
                    className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                    style={{ background: p.accentSoft, color: p.accent }}
                  >
                    <Star className="h-2.5 w-2.5 fill-current" />
                    {Number(t.rating || 4.9).toFixed(1)}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold">{t.name}</div>
                  <div
                    className="truncate text-[11px]"
                    style={{ color: p.muted }}
                  >
                    {t.specialization || "Personal Training"}
                  </div>
                </div>
                <div
                  className="text-[10px] font-semibold"
                  style={{ color: p.accent }}
                >
                  {tVideos.length > 0
                    ? `${tVideos.length} workout ${
                        tVideos.length === 1 ? "video" : "videos"
                      } →`
                    : "View profile →"}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Today Exercise Glass Banner Card */}
      <div data-guide="h-exercise" className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">Today Exercise</span>
          <button
            type="button"
            onClick={() => onNavigate("workouts")}
            className="text-xs font-medium"
            style={{ color: p.muted }}
          >
            See All ({videos.length || 6})
          </button>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("workouts")}
          className="glass-card relative flex min-h-[122px] w-full items-center justify-between overflow-hidden rounded-[24px] p-4 text-left"
          style={GLASS_CARD_STYLE}
        >
          <Image
            src={featuredWorkout?.thumbnail || MOBILE_IMAGES.workout}
            alt={featuredWorkout?.title || "Core & Strength"}
            width={400}
            height={240}
            unoptimized
            className="absolute top-0 right-0 h-full w-3/5 object-cover opacity-70"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(16,18,22,0.94) 38%, rgba(16,18,22,0.25) 100%)",
            }}
          />
          <div className="relative z-10 max-w-[68%] space-y-1.5">
            <span
              className="glass-pill inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium"
              style={{
                background: "rgba(255,255,255,0.08)",
                borderColor: p.border,
                color: p.muted,
              }}
            >
              {featuredWorkout?.trainer || "Home Session"}
            </span>
            <div className="text-base font-extrabold leading-tight">
              {featuredWorkout?.title || "Core & Strength"}
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <span
                className="rounded-full px-2.5 py-1 text-xs font-bold"
                style={{ background: p.accent, color: p.accentText }}
              >
                {featuredWorkout?.duration || "18:24"}
              </span>
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full"
                style={{ background: p.accent, color: p.accentText }}
              >
                <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* Scheduled Glass Toggle Card */}
      <div data-guide="h-scheduled" className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">Scheduled</span>
          <button
            type="button"
            onClick={() => onNavigate("schedule")}
            className="text-xs font-medium"
            style={{ color: p.muted }}
          >
            All Schedules
          </button>
        </div>
        <div
          className="glass-card flex items-center justify-between gap-2 rounded-[22px] p-3.5"
          style={GLASS_CARD_STYLE}
        >
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">
              {nextBooking
                ? `${nextBooking.packageName || "Home Session"}`
                : "Home Trial Session"}
            </div>
            <div className="truncate text-xs" style={{ color: p.muted }}>
              {nextBooking
                ? `${nextBooking.date} • ${nextBooking.time} • ${bookingTrainerLabel}`
                : "Today, 7:00 PM • Reminder"}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleReminder}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-extrabold transition"
            style={{
              background: fitness.scheduledReminder
                ? p.accent
                : "rgba(255,255,255,0.1)",
              color: fitness.scheduledReminder ? p.accentText : p.muted,
            }}
          >
            <span>{fitness.scheduledReminder ? "ON" : "OFF"}</span>
            <span className="h-4 w-4 rounded-full bg-white shadow" />
          </button>
        </div>
      </div>
    </div>
  );
}
