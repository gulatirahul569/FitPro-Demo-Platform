"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const input =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-black focus:outline-none";

// A dropdown with the customer's preferred times, and nothing else.
//
// `options` come from the server (the customer's times that are still in the future).
// Only when NO time is left (they have passed, or all were tried) does a small form
// appear so sales can add a time the customer agreed to on the phone.
export default function SlotPicker({ leadId, options, value, onChange, disabled = false }) {
  const router = useRouter();

  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function addTime() {
    setBusy(true);
    setError("");

    try {
      const res = await fetch(`/api/sales/leads/${encodeURIComponent(leadId)}/slots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, time }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Could not add the time.");
        return;
      }

      setDate("");
      setTime("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (options.length > 0) {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={input}>
        <option value="">Select one of the customer&apos;s times</option>

        {options.map((slot) => (
          <option key={`${slot.date}|${slot.time}`} value={`${slot.date}|${slot.time}`}>
            {slot.label}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-semibold text-amber-900">None of the customer&apos;s times is left</p>

      <p className="mt-1 text-xs leading-5 text-amber-800">
        They have passed or were already tried. Ask the customer for a new time, then add it here.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <input
          type="date"
          min={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={input}
        />

        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={input} />
      </div>

      <button
        type="button"
        disabled={busy || !date || !time}
        onClick={addTime}
        className="mt-3 rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-60"
      >
        {busy ? "Adding..." : "Add this time"}
      </button>

      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
