"use client";

import { useState } from "react";
import { Check, Dumbbell, Plus, X } from "lucide-react";
import {
  DAY_TARGETS,
  GLASS_CARD_STYLE,
  GLASS_PALETTE,
  getUpcomingDaysIST,
} from "./theme";

export default function ScheduleScreen({
  fitness,
  bookings = [],
  onOpenBook,
  onStartTimer,
  onToggleChecklist,
  onAddChecklistItem,
  onRemoveChecklistItem,
  onAddSteps,
}) {
  const p = GLASS_PALETTE;
  const days = getUpcomingDaysIST(6);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [showAddInput, setShowAddInput] = useState(false);
  const [newTaskLabel, setNewTaskLabel] = useState("");
  const [newTaskMins, setNewTaskMins] = useState("20 Mins");

  const selectedDay = days[selectedDayIdx] || days[0];
  const dayBookings = bookings.filter((b) => b.date === selectedDay?.key);

  const targets = [
    ...dayBookings.map((b) => ({
      name: b.packageName || "Booked Home Session",
      dur: b.time || "Scheduled",
      detail: `${b.trainerName} • ${b.status}`,
      isRealBooking: true,
    })),
    ...(DAY_TARGETS[selectedDayIdx % DAY_TARGETS.length] || DAY_TARGETS[0]),
  ];

  const checklist = fitness.checklist || [];
  const doneCount = checklist.filter((x) => x.done).length;
  const pct =
    checklist.length > 0
      ? Math.round((doneCount / checklist.length) * 100)
      : 0;
  const stepPct = Math.min(
    100,
    Math.max(
      20,
      Math.round(
        ((fitness.stepsCurrent || 11000) /
          Math.max(1000, fitness.stepsGoal || 16000)) *
          100
      )
    )
  );

  const handleAddSubmit = (e) => {
    e.preventDefault();
    const label = newTaskLabel.trim();
    if (!label) return;
    onAddChecklistItem?.({ label, mins: newTaskMins });
    setNewTaskLabel("");
    setShowAddInput(false);
  };

  return (
    <div className="space-y-4 px-4 pb-4 mobile-anim-in">
      <div className="flex items-center justify-between pt-2">
        <h1 className="text-xl font-extrabold">Schedule</h1>
        <button
          type="button"
          onClick={() => onOpenBook(selectedDay?.key)}
          className="glass-pill rounded-full px-3 py-1.5 text-xs font-bold"
          style={{ ...GLASS_CARD_STYLE, color: p.accent }}
        >
          + Book Demo
        </button>
      </div>

      {/* Interactive 6-day Calendar Strip */}
      <div className="grid grid-cols-6 gap-1.5">
        {days.map((d, idx) => {
          const active = idx === selectedDayIdx;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setSelectedDayIdx(idx)}
              className="glass-pill rounded-2xl border py-2.5 text-center transition"
              style={{
                background: active ? p.accent : p.glass,
                color: active ? p.accentText : p.text,
                borderColor: active ? p.accent : p.border,
              }}
            >
              <div className="text-sm font-extrabold tabular-nums leading-tight">
                {d.dayNum}
              </div>
              <div className="mt-0.5 text-[11px] opacity-75">{d.weekday}</div>
            </button>
          );
        })}
      </div>

      {/* Day Targets */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">
            {selectedDayIdx === 0 ? "Today's Targets" : `${selectedDay?.label} Targets`}
          </span>
          <span
            className="glass-pill rounded-full px-2.5 py-0.5 text-xs"
            style={{ ...GLASS_CARD_STYLE, color: p.muted }}
          >
            {selectedDay?.label}
          </span>
        </div>

        <div className="space-y-2">
          {targets.map((t, i) => (
            <div
              key={`${t.name}-${i}`}
              className="glass-card flex items-center justify-between gap-2 rounded-[20px] p-3"
              style={GLASS_CARD_STYLE}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{ background: p.accent, color: p.accentText }}
                >
                  <Dumbbell className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{t.name}</div>
                  <div className="truncate text-xs" style={{ color: p.muted }}>
                    {t.dur} • {t.detail}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onStartTimer({ title: t.name })}
                className="shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-bold"
                style={{ color: p.accent }}
              >
                Start
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Weekly Steps & Goals */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">Weekly Steps &amp; Goals</span>
          <div className="flex items-center gap-2">
            <span className="text-xs tabular-nums" style={{ color: p.muted }}>
              {Number(fitness.stepsCurrent || 11000).toLocaleString("en-IN")} /{" "}
              {Number(fitness.stepsGoal || 16000).toLocaleString("en-IN")}
            </span>
            <button
              type="button"
              onClick={onAddSteps}
              className="glass-pill rounded-full px-2 py-0.5 text-[11px] font-bold"
              style={{ ...GLASS_CARD_STYLE, color: p.accent }}
            >
              +1k
            </button>
          </div>
        </div>
        <div
          className="glass-pill relative flex h-5 items-center rounded-full p-1"
          style={GLASS_CARD_STYLE}
        >
          <div
            className="flex h-full items-center justify-end rounded-full pr-1 transition-all"
            style={{
              width: `${Math.max(stepPct, Math.round(pct * 0.4))}%`,
              background: p.accent,
            }}
          >
            <span className="h-3 w-3 rounded-full bg-zinc-900 shadow" />
          </div>
        </div>
      </div>

      {/* Workout Checklist */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">Workout Checklist</span>
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: p.muted }}>
              {doneCount}/{checklist.length} done
            </span>
            <button
              type="button"
              onClick={() => setShowAddInput((v) => !v)}
              className="glass-pill inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
              style={{ ...GLASS_CARD_STYLE, color: p.accent }}
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          </div>
        </div>

        {showAddInput && (
          <form
            onSubmit={handleAddSubmit}
            className="glass-card flex items-center gap-1.5 rounded-[18px] p-2.5"
            style={GLASS_CARD_STYLE}
          >
            <input
              type="text"
              value={newTaskLabel}
              onChange={(e) => setNewTaskLabel(e.target.value)}
              placeholder="e.g. 20m Yoga Flow"
              maxLength={50}
              className="min-w-0 flex-1 rounded-xl border px-2.5 py-1.5 text-xs outline-none"
              style={{
                background: "rgba(255,255,255,0.06)",
                borderColor: p.border,
                color: p.text,
              }}
            />
            <select
              value={newTaskMins}
              onChange={(e) => setNewTaskMins(e.target.value)}
              className="rounded-xl border px-2 py-1.5 text-xs outline-none"
              style={{
                background: "#181a1f",
                borderColor: p.border,
                color: p.text,
              }}
            >
              <option value="15 Mins">15m</option>
              <option value="20 Mins">20m</option>
              <option value="30 Mins">30m</option>
              <option value="45 Mins">45m</option>
            </select>
            <button
              type="submit"
              className="rounded-xl px-3 py-1.5 text-xs font-extrabold"
              style={{ background: p.accent, color: p.accentText }}
            >
              Save
            </button>
          </form>
        )}

        <div className="space-y-2">
          {checklist.map((item, idx) => (
            <div
              key={`${item.label}-${idx}`}
              className="glass-card flex w-full items-center justify-between gap-2 rounded-[20px] p-3"
              style={GLASS_CARD_STYLE}
            >
              <button
                type="button"
                onClick={() => onToggleChecklist(idx)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold"
                  style={{ background: p.accent, color: p.accentText }}
                >
                  {item.mins}
                </span>
                <span
                  className={`truncate text-sm font-bold ${
                    item.done ? "line-through opacity-60" : ""
                  }`}
                >
                  {item.label}
                </span>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-label={`Toggle ${item.label}`}
                  onClick={() => onToggleChecklist(idx)}
                  className="flex h-6 w-6 items-center justify-center rounded-full border-2 transition"
                  style={{
                    borderColor: p.accent,
                    background: item.done ? p.accent : "transparent",
                    color: p.accentText,
                  }}
                >
                  {item.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>
                {checklist.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${item.label}`}
                    onClick={() => onRemoveChecklistItem?.(idx)}
                    className="flex h-6 w-6 items-center justify-center rounded-full"
                    style={{ color: p.muted }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
