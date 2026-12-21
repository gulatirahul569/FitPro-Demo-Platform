"use client";

import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { GLASS_CARD_STYLE, GLASS_PALETTE as p } from "./theme";
import { addDays, itemsFor, streak, todayIST, weekSteps } from "@/lib/scheduleUtils";

// General suggestions by the goal chosen at booking (not trainer-assigned)
const PLANS = {
  "Weight loss": ["Brisk walk", "Low-impact cardio", "Bodyweight circuit"],
  "Muscle gain": ["Push-ups and dips", "Squats and lunges", "Core and back"],
  "Flexibility and yoga": ["Sun salutations", "Hip mobility", "Full-body stretch"],
  "Strength and conditioning": ["Squat circuit", "Plank series", "Conditioning intervals"],
  "Stress relief": ["Breathing practice", "Gentle yoga", "Relaxed walk"],
  default: ["Morning mobility", "Core stability", "Evening stretch"],
};

const INPUT = "w-full min-w-0 rounded-xl border px-2.5 py-2 text-xs outline-none [color-scheme:dark]";
const inputStyle = { background: "rgba(255,255,255,0.06)", borderColor: p.border, color: p.text };
const muted = { color: p.muted };
const solid = { background: p.accent, color: p.accentText };
const CARD = "glass-card rounded-[20px] p-3";
const pretty = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function calendarUrl(b) {
  const start = `${b.date}T${b.time}`.replace(/[-:]/g, "") + "00";
  const endHour = Math.min(23, Number(b.time.slice(0, 2)) + 1);
  const end = `${b.date.replace(/-/g, "")}T${String(endHour).padStart(2, "0")}${b.time.slice(3)}00`;
  const q = new URLSearchParams({
    action: "TEMPLATE", text: b.packageName || "Home fitness session",
    dates: `${start}/${end}`, ctz: "Asia/Kolkata", location: b.address || "",
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

function SessionCard({ booking: b, whatsappNumber, onRequested }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("");
  const [form, setForm] = useState({ date: "", time: "", reason: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function send() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/mobile/bookings/${encodeURIComponent(b.bookingId)}/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, ...form }),
      });
      const data = await res.json();
      if (res.ok) {
        onRequested(b.id, type);
        setType("");
      } else setMessage(data.error);
    } catch {
      setMessage("Network error. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className={`${CARD} space-y-2 text-xs`} style={GLASS_CARD_STYLE}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full justify-between gap-2 text-left">
        <span>
          <span className="block text-sm font-bold">{b.packageName || "Home session"}</span>
          <span style={muted}>{pretty(b.date)} at {b.time}, {b.trainerName || "awaiting trainer"}</span>
        </span>
        <span className="shrink-0 font-bold">{b.status === "Confirmed" ? "Confirmed" : "Pending"}</span>
      </button>

      {open && (
        <>
          {b.address && <p style={muted}>{b.address}</p>}
          <div className="flex flex-wrap gap-3 font-bold underline">
            <a href={calendarUrl(b)} target="_blank" rel="noreferrer">Add to calendar</a>
            {whatsappNumber && (
              <a href={`https://wa.me/${whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(`Help with booking ${b.bookingId}`)}`} target="_blank" rel="noreferrer">WhatsApp support</a>
            )}
            {!b.requested && (
              <>
                <button type="button" className="underline" onClick={() => setType("reschedule")}>Request reschedule</button>
                <button type="button" className="underline" onClick={() => setType("cancel")}>Request cancel</button>
              </>
            )}
          </div>
          {b.requested && <p>Your {b.requested} request was sent. The booking stays as it is until our team contacts you.</p>}
          {type && !b.requested && (
            <div className="space-y-2">
              {type === "reschedule" && (
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" aria-label="New date" min={addDays(todayIST(), 1)} value={form.date} onChange={set("date")} className={INPUT} style={inputStyle} />
                  <input type="time" aria-label="New time" value={form.time} onChange={set("time")} className={INPUT} style={inputStyle} />
                </div>
              )}
              <input aria-label="Reason" placeholder="Reason (optional)" maxLength={200} value={form.reason} onChange={set("reason")} className={INPUT} style={inputStyle} />
              <div className="flex gap-3">
                <button type="button" disabled={busy} onClick={send} className="rounded-full px-4 py-2 font-bold" style={solid}>{busy ? "Sending…" : `Send ${type} request`}</button>
                <button type="button" onClick={() => setType("")}>Keep booking</button>
              </div>
              {message && <p role="alert" className="text-red-400">{message}</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ScheduleScreen({
  fitness, bookings = [], goal = "", whatsappNumber = "", onRequested,
  onOpenBook, onStartTimer, onToggleChecklist, onAddChecklistItem, onRemoveChecklistItem, onAddSteps, onSetStepsGoal,
}) {
  const today = todayIST();
  const [selected, setSelected] = useState(today);
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [mins, setMins] = useState("20 Mins");
  const [repeat, setRepeat] = useState(true);

  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const items = itemsFor(fitness.checklist, selected);
  const plan = PLANS[goal] || PLANS.default;
  const suggestion = plan[new Date(`${selected}T00:00:00Z`).getUTCDay() % plan.length];
  const steps = weekSteps(fitness);
  const stepsGoal = Number(fitness.stepsGoal) || 16000;

  function add(e) {
    e.preventDefault();
    if (!label.trim()) return;
    onAddChecklistItem({ label: label.trim(), mins, repeat, date: selected });
    setLabel("");
    setAdding(false);
  }

  return (
    <div className="space-y-4 px-4 pb-4 mobile-anim-in">
      <div className="flex items-center justify-between pt-2">
        <h1 className="text-xl font-extrabold">Schedule</h1>
        <button type="button" onClick={() => onOpenBook(selected)} className="glass-pill rounded-full px-3 py-1.5 text-xs font-bold" style={GLASS_CARD_STYLE}>+ Book Demo</button>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {days.map((key) => {
          const booked = bookings.some((b) => b.date === key);
          return (
            <button key={key} type="button" onClick={() => setSelected(key)} aria-label={`${pretty(key)}${booked ? ", session booked" : ""}`} className="w-12 shrink-0 rounded-2xl border py-2 text-center text-[11px]" style={selected === key ? solid : inputStyle}>
              <div className="text-sm font-extrabold">{Number(key.slice(8))}</div>
              <div>{pretty(key).slice(0, 3)}</div>
              <div aria-hidden="true">{booked ? "●" : "\u00a0"}</div>
            </button>
          );
        })}
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-bold">Upcoming sessions</h2>
        {bookings.length === 0 && <p className="text-xs" style={muted}>No upcoming sessions. Book a demo to get started.</p>}
        {bookings.map((b) => (
          <SessionCard key={b.id} booking={b} whatsappNumber={whatsappNumber} onRequested={onRequested} />
        ))}
      </section>

      <section className={`${CARD} flex items-center justify-between gap-2`} style={GLASS_CARD_STYLE}>
        <div>
          <h2 className="text-sm font-bold">{suggestion}</h2>
          <p className="text-xs" style={muted}>Suggested for {selected === today ? "today" : pretty(selected)}{goal && goal !== "Other" ? `, ${goal.toLowerCase()}` : ""}</p>
        </div>
        <button type="button" onClick={() => onStartTimer({ title: suggestion })} className="text-xs font-bold">Start</button>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <h2 className="text-sm font-bold">Steps this week</h2>
          <button type="button" onClick={onAddSteps} className="rounded-full border px-2.5 py-1 font-bold" style={inputStyle}>+1,000</button>
        </div>
        <div className="h-3 overflow-hidden rounded-full" style={{ background: inputStyle.background }}>
          <div className="h-full" style={{ width: `${Math.min(100, (steps / stepsGoal) * 100)}%`, background: p.accent }} />
        </div>
        <div className="flex items-center justify-between text-xs" style={muted}>
          <span>{steps.toLocaleString("en-IN")} steps</span>
          <label>
            Goal{" "}
            <select value={stepsGoal} onChange={(e) => onSetStepsGoal(Number(e.target.value))} className="rounded-lg border px-1 py-0.5" style={{ ...inputStyle, background: "#181a1f" }}>
              {[...new Set([stepsGoal, 10000, 16000, 25000, 40000, 50000, 70000])].sort((a, b) => a - b).map((n) => (
                <option key={n} value={n}>{n.toLocaleString("en-IN")}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <h2 className="text-sm font-bold">Checklist</h2>
          <span style={muted}>{items.filter((i) => i.done).length}/{items.length} done, {streak(fitness.checklist)} day streak</span>
          <button type="button" onClick={() => setAdding((v) => !v)} className="inline-flex items-center gap-0.5 font-bold"><Plus className="h-3 w-3" /> Add</button>
        </div>
        {adding && (
          <form onSubmit={add} className={`${CARD} space-y-2`} style={GLASS_CARD_STYLE}>
            <div className="flex gap-1.5">
              <input aria-label="Task" placeholder="e.g. Yoga flow" maxLength={50} value={label} onChange={(e) => setLabel(e.target.value)} className={INPUT} style={inputStyle} />
              <select aria-label="Duration" value={mins} onChange={(e) => setMins(e.target.value)} className="rounded-xl border px-2 text-xs" style={{ ...inputStyle, background: "#181a1f" }}>
                {["15 Mins", "20 Mins", "30 Mins", "45 Mins"].map((m) => <option key={m}>{m}</option>)}
              </select>
              <button type="submit" className="rounded-xl px-3 text-xs font-bold" style={solid}>Save</button>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repeat every day
            </label>
          </form>
        )}
        {selected !== today && <p className="text-xs" style={muted}>You can tick these off on the day.</p>}
        {items.map((item) => (
          <div key={item.index} className={`${CARD} flex items-center gap-2`} style={GLASS_CARD_STYLE}>
            <button type="button" disabled={selected !== today} aria-pressed={item.done} onClick={() => onToggleChecklist(item.index)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2" style={{ borderColor: p.accent, ...(item.done && solid) }}>
                {item.done && <Check className="h-3.5 w-3.5" />}
              </span>
              <span className={`truncate text-sm font-bold ${item.done ? "line-through opacity-60" : ""}`}>{item.label}</span>
              <span className="ml-auto shrink-0 text-xs" style={muted}>{item.mins}</span>
            </button>
            <button type="button" aria-label={`Remove ${item.label}`} onClick={() => onRemoveChecklistItem(item.index)} style={muted}><X className="h-4 w-4" /></button>
          </div>
        ))}
      </section>
    </div>
  );
}
