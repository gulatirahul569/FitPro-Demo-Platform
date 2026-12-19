"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Check,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Send,
  Star,
  X,
} from "lucide-react";
import { GLASS_PALETTE, MOBILE_IMAGES, getYouTubeId } from "./theme";
import { formatPrice } from "@/lib/packages";
import { minBookableDateIST } from "@/lib/validateSlots";

function SafeAvatar({ src, alt, width, height, className, style }) {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      key={src}
      src={!failed && src ? src : MOBILE_IMAGES.coach}
      alt={alt || "Trainer"}
      width={width}
      height={height}
      unoptimized
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}

const TIME_SLOTS = ["06:30", "07:30", "18:00", "19:00"];
const TIME_LABELS = {
  "06:30": "6:30 AM",
  "07:30": "7:30 AM",
  "18:00": "6:00 PM",
  "19:00": "7:00 PM",
};

export default function MobileModals({
  modal,
  activeExercise,
  onClose,
  notifications = [],
  unreadCount = 0,
  notificationsDismissed = false,
  onMarkNotificationsRead,
  onDismissNotifications,
  coachName = "Coach Neha",
  coachPhoto = "/trainers-hero-branded.webp",
  chatMessages = [],
  onSendChat,
  whatsappNumber = "",
  packages = [],
  defaultBookDate = "",
  onCompleteExercise,
  selectedTrainer = null,
  trainerVideos = [],
  onStartTimer,
  onOpenBookModal,
  onOpenChatModal,
  isLoggedIn = false,
}) {
  const p = GLASS_PALETTE;
  const [timerSeconds, setTimerSeconds] = useState(45);
  const [timerRunning, setTimerRunning] = useState(true);
  const [completedSaved, setCompletedSaved] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [selectedSlug, setSelectedSlug] = useState(
    packages[0]?.slug || "yoga-demo"
  );
  const [selectedSlot, setSelectedSlot] = useState("19:00");

  useEffect(() => {
    if (modal !== "timer" || !timerRunning || timerSeconds <= 0) return;
    const id = setInterval(() => {
      setTimerSeconds((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [modal, timerRunning, timerSeconds]);

  if (!modal) return null;

  const selectedPkg =
    packages.find((pk) => pk.slug === selectedSlug) || packages[0];
  const ytId = activeExercise?.videoUrl
    ? getYouTubeId(activeExercise.videoUrl)
    : null;
  const isTimerDone = timerSeconds === 0;

  const minDate = minBookableDateIST();
  const targetBookDate =
    defaultBookDate && defaultBookDate >= minDate ? defaultBookDate : minDate;
  const continueBookHref = `/book-demo?package=${encodeURIComponent(
    selectedPkg?.slug || "yoga-demo"
  )}&date=${encodeURIComponent(targetBookDate)}&time=${encodeURIComponent(
    selectedSlot
  )}`;

  const whatsappHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hi! I'm chatting from the KP Wellora app and would like help with a home fitness session.`
      )}`
    : "";

  const handleChatSubmit = (e) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    setChatInput("");
    onSendChat(txt);
  };

  const handleFinishTimer = () => {
    if (!completedSaved) {
      setCompletedSaved(true);
      onCompleteExercise?.();
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm md:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[85dvh] overflow-y-auto no-scrollbar rounded-t-[28px] border-t p-5 pb-7 glass-card mobile-anim-in"
        style={{
          background: p.glassStrong,
          color: p.text,
          borderColor: p.border,
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="mx-auto h-1 w-10 rounded-full bg-white/30" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-7 w-7 items-center justify-center rounded-full"
            style={{ background: "rgba(255,255,255,0.08)", color: p.muted }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {modal === "notifications" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold">Notifications</div>
              {isLoggedIn && unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkNotificationsRead}
                  className="text-xs font-semibold"
                  style={{ color: p.accent }}
                >
                  Mark all read
                </button>
              )}
              {!isLoggedIn && !notificationsDismissed && (
                <button
                  type="button"
                  onClick={onDismissNotifications}
                  className="text-xs font-semibold"
                  style={{ color: p.accent }}
                >
                  Clear
                </button>
              )}
            </div>

            {notifications.length > 0 ? (
              <div className="space-y-2">
                {notifications.slice(0, 6).map((n) => (
                  <div
                    key={n._id || n.id || n.title}
                    className="space-y-1 rounded-2xl border p-3 text-xs"
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      borderColor: p.border,
                    }}
                  >
                    <div className="font-bold">{n.title}</div>
                    {n.body && <div style={{ color: p.muted }}>{n.body}</div>}
                  </div>
                ))}
              </div>
            ) : notificationsDismissed ? (
              <div
                className="rounded-2xl border p-4 text-center text-xs"
                style={{
                  background: "rgba(255,255,255,0.04)",
                  borderColor: p.border,
                  color: p.muted,
                }}
              >
                You&apos;re all caught up.
              </div>
            ) : (
              <div className="space-y-2">
                <div
                  className="space-y-1 rounded-2xl border p-3 text-xs"
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    borderColor: p.border,
                  }}
                >
                  <div className="font-bold">{coachName} is ready for your demo</div>
                  <div style={{ color: p.muted }}>
                    Book a home fitness demo and get matched with a certified trainer near you.
                  </div>
                </div>
                <div
                  className="space-y-1 rounded-2xl border p-3 text-xs"
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    borderColor: p.border,
                  }}
                >
                  <div className="font-bold">Track your BMI &amp; weekly sessions</div>
                  <div style={{ color: p.muted }}>
                    {isLoggedIn
                      ? "Your mobile progress syncs automatically with your account."
                      : "Sign in anytime to save your weekly calories, workout checklist, and bookings."}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {modal === "chat" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <SafeAvatar
                  src={coachPhoto}
                  alt={coachName}
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-full object-cover"
                />
                <div>
                  <div className="text-sm font-bold">{coachName}</div>
                  <div className="text-xs" style={{ color: p.accent }}>
                    Online • KP Wellora
                  </div>
                </div>
              </div>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
            </div>

            <div className="no-scrollbar max-h-44 space-y-2 overflow-y-auto">
              {chatMessages.map((msg, i) => (
                <div
                  key={`${msg.from}-${i}`}
                  className={`flex ${
                    msg.from === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className="max-w-[82%] rounded-2xl px-3 py-2 text-xs"
                    style={{
                      background:
                        msg.from === "user"
                          ? p.accent
                          : "rgba(255,255,255,0.08)",
                      color: msg.from === "user" ? p.accentText : p.text,
                    }}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onSendChat("Yes, mat is ready!")}
                className="flex-1 rounded-xl border py-2 text-xs font-semibold"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderColor: p.border,
                }}
              >
                Yes, ready!
              </button>
              <button
                type="button"
                onClick={() => onSendChat("What package price fits me?")}
                className="flex-1 rounded-xl border py-2 text-xs font-semibold"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderColor: p.border,
                }}
              >
                Packages?
              </button>
            </div>

            <form onSubmit={handleChatSubmit} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Write a message..."
                className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderColor: p.border,
                  color: p.text,
                }}
              />
              <button
                type="submit"
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: p.accent, color: p.accentText }}
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}

        {modal === "timer" && (
          <div className="space-y-3 text-center">
            <div
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: p.accent }}
            >
              {isTimerDone
                ? "Session Complete"
                : activeExercise?.videoUrl && !videoFailed
                  ? "Now Playing • Workout Timer"
                  : "Sample Preview • Workout Timer"}
            </div>
            <div className="text-lg font-extrabold">
              {activeExercise?.title || "Core Workout"}
            </div>
            {activeExercise?.trainer && (
              <div className="text-xs" style={{ color: p.muted }}>
                by {activeExercise.trainer}
              </div>
            )}

            <div
              className="overflow-hidden rounded-2xl border bg-black"
              style={{ borderColor: p.border }}
            >
              {activeExercise?.videoUrl && !videoFailed ? (
                ytId ? (
                  <iframe
                    className="aspect-video w-full"
                    src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
                    title={activeExercise.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={activeExercise.videoUrl}
                    poster={activeExercise.thumbnail || undefined}
                    controls
                    autoPlay
                    playsInline
                    onError={() => setVideoFailed(true)}
                    className="aspect-video w-full object-contain"
                  />
                )
              ) : (
                <div className="relative aspect-video w-full overflow-hidden">
                  <Image
                    src={activeExercise?.thumbnail || MOBILE_IMAGES.exercise}
                    alt={activeExercise?.title || "Workout"}
                    fill
                    unoptimized
                    className="object-cover opacity-65"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 p-3">
                    <span className="rounded-full border border-white/25 bg-black/65 px-3 py-1 text-[11px] font-semibold text-white">
                      {videoFailed
                        ? "Video stream unavailable inline — open full page below"
                        : "Sample preview — full video uploaded soon"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {activeExercise?.id &&
              !String(activeExercise.id).startsWith("ex-") && (
                <Link
                  href={`/videos/${encodeURIComponent(String(activeExercise.id))}`}
                  onClick={onClose}
                  className="inline-flex items-center justify-center rounded-full border px-4 py-1.5 text-xs font-bold transition hover:bg-white/10"
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    borderColor: p.border,
                    color: p.accent,
                  }}
                >
                  Open Full Video Page →
                </Link>
              )}

            <div className="py-1 text-4xl font-black tabular-nums">
              00:{String(timerSeconds).padStart(2, "0")}
            </div>

            {isTimerDone && (
              <div className="text-xs font-semibold" style={{ color: p.accent }}>
                Great work! Tap Finish to log +15 mins &amp; +95 kcal.
              </div>
            )}

            <div className="flex gap-2">
              {!isTimerDone && (
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-3 text-xs font-extrabold"
                  style={{ background: p.accent, color: p.accentText }}
                >
                  {timerRunning ? (
                    <>
                      <Pause className="h-4 w-4 fill-current" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" /> Resume
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setTimerSeconds(45);
                  setTimerRunning(true);
                }}
                aria-label="Reset timer"
                className="flex items-center justify-center rounded-full border px-3.5 py-3 text-xs font-bold"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  borderColor: p.border,
                }}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleFinishTimer}
                className={`${
                  isTimerDone ? "flex-1" : "px-5"
                } rounded-full py-3 text-xs font-extrabold`}
                style={
                  isTimerDone
                    ? { background: p.accent, color: p.accentText }
                    : {
                        background: "rgba(255,255,255,0.08)",
                        border: `1px solid ${p.border}`,
                      }
                }
              >
                Finish
              </button>
            </div>
          </div>
        )}

        {modal === "book" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-base font-extrabold">Book Home Demo</div>
              <span className="text-xs" style={{ color: p.muted }}>
                {targetBookDate}
              </span>
            </div>

            <div className="no-scrollbar max-h-48 space-y-1.5 overflow-y-auto">
              {packages.map((pk) => {
                const active = selectedPkg?.slug === pk.slug;
                return (
                  <button
                    key={pk.slug}
                    type="button"
                    onClick={() => setSelectedSlug(pk.slug)}
                    className="flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition"
                    style={{
                      background: active
                        ? "rgba(255,255,255,0.1)"
                        : "rgba(255,255,255,0.03)",
                      borderColor: active ? p.accent : p.border,
                    }}
                  >
                    <span>
                      {pk.name} ({pk.sessions})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      {formatPrice(pk.price)}
                      {active && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <div className="mb-1.5 text-xs" style={{ color: p.muted }}>
                Preferred time slot
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TIME_SLOTS.map((sl) => {
                  const active = selectedSlot === sl;
                  return (
                    <button
                      key={sl}
                      type="button"
                      onClick={() => setSelectedSlot(sl)}
                      className="rounded-full border px-3 py-1.5 text-xs font-bold transition"
                      style={{
                        background: active
                          ? p.accent
                          : "rgba(255,255,255,0.06)",
                        color: active ? p.accentText : p.text,
                        borderColor: active ? p.accent : p.border,
                      }}
                    >
                      {TIME_LABELS[sl]}
                    </button>
                  );
                })}
              </div>
            </div>

            <Link
              href={continueBookHref}
              onClick={onClose}
              className="block w-full rounded-full py-3 text-center text-xs font-extrabold transition hover:opacity-95"
              style={{ background: p.accent, color: p.accentText }}
            >
              Continue ({selectedPkg ? formatPrice(selectedPkg.price) : "Book Demo"} •{" "}
              {TIME_LABELS[selectedSlot]}) →
            </Link>
          </div>
        )}

        {modal === "trainer" && selectedTrainer && (
          <div className="space-y-3.5">
            <div className="flex items-center gap-3">
              <SafeAvatar
                src={selectedTrainer.photo}
                alt={selectedTrainer.name}
                width={60}
                height={60}
                className="h-15 w-15 shrink-0 rounded-2xl border object-cover"
                style={{ borderColor: p.border }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <div className="truncate text-base font-extrabold">
                    {selectedTrainer.name}
                  </div>
                  <span
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{ background: p.accentSoft, color: p.accent }}
                  >
                    <Star className="h-3 w-3 fill-current" />
                    {Number(selectedTrainer.rating || 4.9).toFixed(1)}
                  </span>
                </div>
                <div className="truncate text-xs" style={{ color: p.muted }}>
                  {selectedTrainer.specialization || "Personal Training"}
                  {selectedTrainer.experience
                    ? ` • ${selectedTrainer.experience}`
                    : ""}
                </div>
                {selectedTrainer.location && (
                  <div
                    className="mt-0.5 inline-flex items-center gap-1 text-[11px]"
                    style={{ color: p.muted }}
                  >
                    <MapPin className="h-3 w-3" />
                    {selectedTrainer.location}
                  </div>
                )}
              </div>
            </div>

            {(selectedTrainer.bio || selectedTrainer.description) && (
              <p className="text-xs leading-relaxed" style={{ color: p.muted }}>
                {selectedTrainer.bio || selectedTrainer.description}
              </p>
            )}

            {Array.isArray(selectedTrainer.specialties) &&
              selectedTrainer.specialties.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTrainer.specialties.slice(0, 4).map((sp) => (
                    <span
                      key={sp}
                      className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        borderColor: p.border,
                      }}
                    >
                      {sp}
                    </span>
                  ))}
                </div>
              )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onOpenBookModal?.()}
                className="flex-1 rounded-full py-2.5 text-xs font-extrabold transition hover:opacity-95"
                style={{ background: p.accent, color: p.accentText }}
              >
                Book Demo →
              </button>
              {onOpenChatModal && (
                <button
                  type="button"
                  onClick={() => onOpenChatModal()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold"
                  style={{
                    background: "rgba(255,255,255,0.07)",
                    borderColor: p.border,
                  }}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat
                </button>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: p.muted }}>
                Videos by {selectedTrainer.name} ({trainerVideos.length})
              </div>
              {trainerVideos.length > 0 ? (
                <div className="space-y-2">
                  {trainerVideos.map((vid) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => onStartTimer?.(vid)}
                      className="flex w-full items-center gap-3 rounded-2xl border p-2 text-left transition hover:bg-white/10"
                      style={{
                        background: "rgba(255,255,255,0.05)",
                        borderColor: p.border,
                      }}
                    >
                      <div className="relative h-14 w-22 shrink-0 overflow-hidden rounded-xl">
                        <Image
                          src={vid.thumbnail || MOBILE_IMAGES.exercise}
                          alt={vid.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 text-white">
                          <Play className="h-4 w-4 fill-current" />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold">
                          {vid.title}
                        </div>
                        <div
                          className="mt-0.5 truncate text-[11px]"
                          style={{ color: p.muted }}
                        >
                          {vid.duration || "20 Mins"} •{" "}
                          {(vid.category || "Workout").replace(/-/g, " ")}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-3 text-center text-xs"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    borderColor: p.border,
                    color: p.muted,
                  }}
                >
                  No videos uploaded for this trainer yet. Tap Book Demo to train live at home.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
