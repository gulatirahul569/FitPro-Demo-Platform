"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCheck, Clock, Loader2, UserX, X, AlertTriangle } from "lucide-react";
import { checkTrainerScheduleWarning } from "@/lib/trainerScheduleRules";

export default function DemoBookingActions({ booking }) {
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState("");
  const [error, setError] = useState("");
  const [scheduleWarning, setScheduleWarning] = useState("");
  const [showReschedule, setShowReschedule] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [choice, setChoice] = useState(""); // "2026-09-20|17:00"

  // Demo and intro sessions: only the customer's OTHER preferred times (a dropdown).
  // Package sessions: any time, because the customer's 3 times were for the first session.
  const pickFromList = booking.kind !== "package-session";
  const slotOptions = booking.slotOptions || [];

  const canAcceptOrDecline = [
    "Waiting for Trainer",
    "Waiting for Customer",
    "Pending Payment",
  ].includes(booking.status);

  const canRespond =
  canAcceptOrDecline ||
  booking.status === "Confirmed" ||
  booking.status === "Rescheduled";

  // The session time has passed, so it can be marked as done or as a no-show.
  // Read once when the card first appears; the server checks again on save.
  const [sessionStarted] = useState(
    () => new Date(`${booking.date}T${booking.time}:00+05:30`).getTime() <= Date.now()
  );

  const canFinish = booking.status === "Confirmed" && sessionStarted;

  async function respond(action, extra = {}) {
    if (busy) return;

    // Phase 5: Check schedule warning on reschedule requests
    if (action === "reschedule") {
      const scheduleRes = checkTrainerScheduleWarning(booking.trainerSchedule, extra.date, extra.time);
      if (!scheduleRes.matches) {
        setScheduleWarning(scheduleRes.reason);
        return;
      }
    }

    setBusy(true);
    setPendingAction(action);
    setError("");

    try {
      const res = await fetch(
        `/api/trainer/demo-bookings/${encodeURIComponent(
          booking.bookingId
        )}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...extra }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        return;
      }

      setShowReschedule(false);
      setDate("");
      setTime("");

      // The change worked; a warning means a follow-up step needs a look.
      if (data.warning) setError(data.warning);

      router.refresh();
    } catch {
      setError(
        "Could not confirm the result. Refresh the page before trying again."
      );
    } finally {
      setBusy(false);
      setPendingAction("");
    }
  }

  if (!canRespond) return null;

  return (
    <div className="mt-4 border-t border-gray-100 pt-4">
      {!showReschedule ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {canFinish && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => respond("complete")}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingAction === "complete" ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck size={16} aria-hidden="true" />
                )}
                {pendingAction === "complete" ? "Saving..." : "Mark completed"}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => respond("no-show")}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingAction === "no-show" ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <UserX size={16} aria-hidden="true" />
                )}
                {pendingAction === "no-show" ? "Saving..." : "Customer did not show"}
              </button>
            </>
          )}

          {canAcceptOrDecline && (
            <button
              type="button"
              disabled={busy}
              onClick={() => respond("accept")}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === "accept" ? (
                <Loader2
                  size={16}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Check size={16} aria-hidden="true" />
              )}

              {pendingAction === "accept"
                ? "Accepting..."
                : "Accept booking"}
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setError("");
              setShowReschedule(true);
            }}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Clock size={16} aria-hidden="true" />
            Reschedule
          </button>

          {canAcceptOrDecline && (
            <button
              type="button"
              disabled={busy}
              onClick={() => respond("decline")}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === "decline" ? (
                <Loader2
                  size={16}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <X size={16} aria-hidden="true" />
              )}

              {pendingAction === "decline"
                ? "Declining..."
                : "Decline"}
            </button>
          )}
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            respond(
              "reschedule",
              pickFromList
                ? { date: choice.split("|")[0], time: choice.split("|")[1] }
                : { date, time }
            );
          }}
          className="rounded-xl border border-gray-200 bg-gray-50 p-4"
        >
          <p className="text-sm font-semibold text-black">
            Propose a new time
          </p>

          <p className="mb-4 mt-1 text-xs leading-5 text-gray-500">
            {pickFromList
              ? "Choose one of the customer's other preferred times. Sales will confirm it with the customer. All times are in IST."
              : "Sales will confirm the proposed time with the customer. All times are in IST."}
          </p>

          {pickFromList ? (
            slotOptions.length > 0 ? (
              <label className="block text-xs font-medium text-gray-600">
                Customer&apos;s other times

                <select
                  required
                  disabled={busy}
                  value={choice}
                  onChange={(event) => setChoice(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-black focus:border-black focus:outline-none disabled:opacity-60"
                >
                  <option value="">Select a time</option>

                  {slotOptions.map((slot) => (
                    <option key={`${slot.date}|${slot.time}`} value={`${slot.date}|${slot.time}`}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                The customer has no other preferred time left.{" "}
                {canAcceptOrDecline
                  ? "Please decline this booking so Sales can arrange another time."
                  : "Please contact Sales to arrange another time."}
              </p>
            )
          ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-gray-600">
              Proposed date

              <input
                type="date"
                required
                disabled={busy}
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-black focus:border-black focus:outline-none disabled:opacity-60"
              />
            </label>

            <label className="block text-xs font-medium text-gray-600">
              Proposed time (IST)

              <input
                type="time"
                required
                disabled={busy}
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-black focus:border-black focus:outline-none disabled:opacity-60"
              />
            </label>
          </div>
          )}

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              disabled={busy || (pickFromList ? !choice : !date || !time)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && (
                <Loader2
                  size={16}
                  className="animate-spin"
                  aria-hidden="true"
                />
              )}

              {busy ? "Sending..." : "Send reschedule request"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setShowReschedule(false);
                setError("");
              }}
              className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {scheduleWarning && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Schedule Warning</p>
            <p className="mt-0.5">{scheduleWarning}</p>
            <button
              type="button"
              onClick={() => {
                setScheduleWarning("");
                const extra = pickFromList
                  ? { date: choice.split("|")[0], time: choice.split("|")[1] }
                  : { date, time };
                setBusy(true);
                setPendingAction("reschedule");
                fetch(`/api/trainer/demo-bookings/${encodeURIComponent(booking.bookingId)}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "reschedule", ...extra }),
                })
                  .then((res) => res.json())
                  .then((data) => {
                    if (data.error) setError(data.error);
                    else {
                      setShowReschedule(false);
                      router.refresh();
                    }
                  })
                  .catch(() => setError("Network error"))
                  .finally(() => {
                    setBusy(false);
                    setPendingAction("");
                  });
              }}
              className="mt-2 rounded-md bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
            >
              Send Reschedule Anyway
            </button>
          </div>
        </div>
      )}
    </div>
  );
}