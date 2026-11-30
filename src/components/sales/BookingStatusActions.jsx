"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Loader2, UserX, XCircle } from "lucide-react";

const LIVE = [
  "Waiting for Customer",
  "Waiting for Trainer",
  "Pending Payment",
  "Confirmed",
  "Rescheduled",
];

// Sales buttons for one booking: mark it done, mark a no-show, or cancel it.
// The server checks every rule again, this only decides which buttons to show.
export default function BookingStatusActions({ booking }) {
  const router = useRouter();

  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  // Read once when the card first appears.
  const [started] = useState(
    () => new Date(`${booking.date}T${booking.time}:00+05:30`).getTime() <= Date.now()
  );

  const canFinish = booking.status === "Confirmed" && started;
  const canCancel = LIVE.includes(booking.status);

  if (!canFinish && !canCancel) return null;

  async function change(status) {
    if (busy) return;

    if (
      status === "Cancelled" &&
      !window.confirm("Cancel this booking? The customer's trainer slot will be released.")
    ) {
      return;
    }

    setBusy(status);
    setError("");
    setWarning("");

    try {
      const res = await fetch(`/api/sales/demo-bookings/${encodeURIComponent(booking.bookingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", status }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        return;
      }

      if (data.warning) setWarning(data.warning);

      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy("");
    }
  }

  const btn =
    "inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:border-black disabled:opacity-60";

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {canFinish && (
          <>
            <button type="button" disabled={Boolean(busy)} onClick={() => change("Completed")} className={btn}>
              {busy === "Completed" ? <Loader2 size={13} className="animate-spin" /> : <CheckCheck size={13} />}
              Mark completed
            </button>

            <button type="button" disabled={Boolean(busy)} onClick={() => change("No Show")} className={btn}>
              {busy === "No Show" ? <Loader2 size={13} className="animate-spin" /> : <UserX size={13} />}
              Customer no-show
            </button>
          </>
        )}

        {canCancel && (
          <button type="button" disabled={Boolean(busy)} onClick={() => change("Cancelled")} className={btn}>
            {busy === "Cancelled" ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />}
            Cancel booking
          </button>
        )}
      </div>

      {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      {warning && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{warning}</p>}
    </div>
  );
}
