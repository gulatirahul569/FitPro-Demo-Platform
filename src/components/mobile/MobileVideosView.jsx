"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Search, X } from "lucide-react";
import { trainers as mockTrainers } from "@/data/trainers";
import { GLASS_CARD_STYLE, GLASS_PALETTE } from "./theme";
import WorkoutsScreen from "./WorkoutsScreen";
import MobileBottomNav from "./MobileBottomNav";
import MobileModals from "./MobileModals";

export default function MobileVideosView({
  videos = [],
  query = "",
  onQueryChange,
  initialTrainerFilter = "",
}) {
  const p = GLASS_PALETTE;
  const [modal, setModal] = useState(null);
  const [activeExercise, setActiveExercise] = useState(null);
  const [selectedTrainerOverride, setSelectedTrainerOverride] = useState(null);
  const [dbTrainers, setDbTrainers] = useState([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/trainers/public")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.trainers)) {
          setDbTrainers(data.trainers);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const cleanVideos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videos
      .filter((v) => v?.title)
      .map((v, idx) => ({
        ...v,
        id: String(v.id || `vid-${idx}`),
        trainerId: v.trainerId ? String(v.trainerId) : "",
        trainer: v.trainer || "KP Wellora Coach",
      }))
      .filter((v) => {
        if (!q) return true;
        return (
          v.title?.toLowerCase().includes(q) ||
          v.trainer?.toLowerCase().includes(q) ||
          v.category?.toLowerCase().includes(q)
        );
      });
  }, [videos, query]);

  const trainersList = useMemo(() => {
    const map = new Map();
    for (const t of [...mockTrainers, ...dbTrainers]) {
      const id = String(t.id);
      if (!map.has(id)) {
        map.set(id, { ...t, id });
      }
    }
    for (const v of cleanVideos) {
      if (
        v.trainer &&
        !Array.from(map.values()).some(
          (m) => m.name.toLowerCase() === v.trainer.toLowerCase()
        )
      ) {
        const key = v.trainerId || v.trainer;
        if (!map.has(key)) {
          map.set(key, {
            id: key,
            name: v.trainer,
            specialization: "Certified Trainer",
          });
        }
      }
    }
    return Array.from(map.values());
  }, [cleanVideos, dbTrainers]);

  const initialMatchedId = useMemo(() => {
    const raw = String(initialTrainerFilter || "").trim().toLowerCase();
    if (!raw) return "";
    const found = trainersList.find(
      (t) =>
        String(t.id).toLowerCase() === raw ||
        String(t.name || "").trim().toLowerCase() === raw
    );
    return found ? String(found.id) : "";
  }, [initialTrainerFilter, trainersList]);

  const trainerFilterId =
    selectedTrainerOverride !== null
      ? selectedTrainerOverride
      : initialMatchedId;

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

      <div className="relative z-10 space-y-2 pt-3">
        {/* Compact Search Header */}
        <div className="flex items-center gap-2 px-4">
          <Link
            href="/?tab=home"
            aria-label="Back to Home"
            className="glass-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
            style={GLASS_CARD_STYLE}
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div
            className="glass-card flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 py-2"
            style={GLASS_CARD_STYLE}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: p.muted }} />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange?.(e.target.value)}
              placeholder="Search workouts or trainers..."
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
          <Link
            href="/trainers"
            className="glass-pill shrink-0 rounded-full border px-3 py-2 text-xs font-bold"
            style={{
              background: "rgba(255,255,255,0.08)",
              borderColor: p.border,
              color: p.accent,
            }}
          >
            Trainers
          </Link>
        </div>

        <WorkoutsScreen
          videos={cleanVideos}
          trainers={trainersList}
          trainerFilterId={trainerFilterId}
          onTrainerFilterChange={setSelectedTrainerOverride}
          onStartTimer={(ex) => {
            setActiveExercise(ex);
            setModal("timer");
          }}
        />
      </div>

      <MobileBottomNav activeTab="workouts" />

      <MobileModals
        key={`${modal || "closed"}-${activeExercise?.id || activeExercise?.title || ""}`}
        modal={modal}
        activeExercise={activeExercise}
        onClose={() => setModal(null)}
      />
    </div>
  );
}
