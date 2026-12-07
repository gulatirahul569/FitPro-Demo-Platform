"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import StatusBadge from "@/components/sales/StatusBadge";
import BookingStatusActions from "@/components/sales/BookingStatusActions";
import SlotPicker from "@/components/sales/SlotPicker";

const box = "rounded-2xl border border-gray-200 bg-white p-6";
const input =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-black focus:outline-none";
const btn =
  "rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-60";
const btnLight =
  "rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:border-black disabled:opacity-60";

const ATTEMPT_STYLE = {
  Scheduled: "bg-yellow-50 text-yellow-700",
  Approved: "bg-green-50 text-green-700",
  Rejected: "bg-red-50 text-red-700",
  "Trainer Declined": "bg-gray-100 text-gray-600",
  "No Show": "bg-gray-100 text-gray-600",
  Cancelled: "bg-gray-100 text-gray-600",
};

const KIND_LABEL = {
  intro: "Intro session",
  "package-session": "Package session",
  demo: "Demo",
};

function todayIST() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

// The package of a MAIN-package lead: start it (new or returning customer), run the
// trial with up to 3 trainers, then the sessions. Every rule is enforced by the server;
// this screen only guides the sales person and shows the result.
export default function EnrollmentPanel({
  lead, // { leadId, packageName, onboardingStatus, matchStatus, customerType }
  enrollment, // null until the package is started
  bookings = [], // every booking of this enrollment
  trainers = [], // [{ id, name, location }]
  blockedTrainerIds = [],
  attemptsLeft = 0,
  slotOptions = [], // the customer's preferred times that are still in the future
  customerOnboardingEnabled = false,
}) {
  const router = useRouter();

  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  const [showDirect, setShowDirect] = useState(false);
  const [directTrainer, setDirectTrainer] = useState("");

  const [trainerId, setTrainerId] = useState("");
  const [slot, setSlot] = useState(""); // trial: "2026-09-20|17:00" chosen from the customer's times
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [notes, setNotes] = useState("");

  const [verdictFor, setVerdictFor] = useState("");
  const [reason, setReason] = useState("");

  const [showRefund, setShowRefund] = useState(false);
  const [refundReason, setRefundReason] = useState("");

  async function call(key, url, method, payload, onDone) {
    if (busy) return;

    setBusy(key);
    setError("");
    setWarning("");

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        return;
      }

      if (data.warning) setWarning(data.warning);

      onDone?.();
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy("");
    }
  }

  const start = (customerType) =>
    call("start", `/api/sales/leads/${lead.leadId}/enrollment`, "POST", {
      customerType,
      trainerId: customerType === "returning" ? directTrainer || undefined : undefined,
    });

  const schedule = (fixedTrainerId) =>
    call(
      "schedule",
      `/api/sales/enrollments/${enrollment.enrollmentId}/sessions`,
      "POST",
      {
        trainerId: fixedTrainerId || trainerId,
        // Intro sessions use the customer's own times; package sessions are free.
        date: isTrial ? slot.split("|")[0] : date,
        time: isTrial ? slot.split("|")[1] : time,
        notes,
      },
      () => {
        setTrainerId("");
        setSlot("");
        setDate("");
        setTime("");
        setNotes("");
      }
    );

  const feedback = (bookingId, outcome) =>
    call(
      "feedback",
      `/api/sales/enrollments/${enrollment.enrollmentId}`,
      "PATCH",
      { action: "feedback", bookingId, outcome, reason },
      () => {
        setVerdictFor("");
        setReason("");
      }
    );

  const refundReview = () =>
    call(
      "refund",
      `/api/sales/enrollments/${enrollment.enrollmentId}`,
      "PATCH",
      { action: "refund-review", reason: refundReason },
      () => {
        setShowRefund(false);
        setRefundReason("");
      }
    );

  const messages = (
    <>
      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {warning && <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">{warning}</p>}
    </>
  );

  const spinner = (key) => (busy === key ? <Loader2 size={15} className="mr-2 inline animate-spin" /> : null);

  /* ---------------------------- not started yet ---------------------------- */

  if (!enrollment) {
    if (customerOnboardingEnabled) {
      const onboardingDone = lead.onboardingStatus === "complete";
      const possiblePending = lead.matchStatus === "possible";
      const isReturning = lead.matchStatus === "returning" || lead.customerType === "returning";

      if (!onboardingDone || possiblePending) {
        return (
          <div className={box}>
            <h2 className="text-lg font-semibold text-black">Package</h2>
            <p className="mt-1 text-sm text-gray-500">{lead.packageName}</p>
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
              <p className="font-semibold">
                {possiblePending ? "Start locked — awaiting admin review" : "Start locked — onboarding required"}
              </p>
              <p className="mt-1">
                {possiblePending
                  ? "A possible customer match was found. Admin must confirm or unlink it before starting the package."
                  : "Send the onboarding link (or fill on behalf) above before starting a trial or package."}
              </p>
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled className={`${btn} opacity-50 cursor-not-allowed`}>
                {isReturning ? "Start package" : "Start trial"}
              </button>
            </div>
            {messages}
          </div>
        );
      }

      return (
        <div className={box}>
          <h2 className="text-lg font-semibold text-black">Package</h2>
          <p className="mt-1 text-sm text-gray-500">
            {lead.packageName} ·{" "}
            <span className="font-medium text-black">
              {isReturning ? "Returning customer (starts directly)" : "New customer (trial first)"}
            </span>
          </p>

          {isReturning ? (
            <div className="mt-4 space-y-3 rounded-xl border border-gray-200 p-4">
              <p className="text-xs leading-5 text-gray-500">
                Verified returning customer. No trial needed — the package starts directly.
              </p>
              <select value={directTrainer} onChange={(e) => setDirectTrainer(e.target.value)} className={input}>
                <option value="">Trainer (optional, can be set with the first session)</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.location ? ` — ${t.location}` : ""}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => start("returning")}
                className={btn}
              >
                {spinner("start")}Start package
              </button>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-gray-200 p-4">
              <p className="text-xs leading-5 text-gray-500">
                New customer. The customer tries up to 3 trainers first. After that, the amount goes to refund review.
              </p>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => start("new")}
                className={`${btn} mt-3`}
              >
                {spinner("start")}Start trial
              </button>
            </div>
          )}

          {messages}
        </div>
      );
    }

    return (
      <div className={box}>
        <h2 className="text-lg font-semibold text-black">Package</h2>

        <p className="mt-1 text-sm text-gray-500">
          {lead.packageName}. Is this a new customer or a returning one?
        </p>

        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-sm font-semibold text-black">New customer: start with a trial</p>

            <p className="mt-1 text-xs leading-5 text-gray-500">
              The customer tries a trainer first. If they are not happy, they can try up to 3
              trainers. After that the amount goes to refund review.
            </p>

            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => start("new")}
              className={`${btn} mt-3`}
            >
              {spinner("start")}Start trial
            </button>
          </div>

          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-sm font-semibold text-black">Returning customer: start directly</p>

            <p className="mt-1 text-xs leading-5 text-gray-500">
              No trial. The package becomes active straight away.
            </p>

            {!showDirect ? (
              <button type="button" onClick={() => setShowDirect(true)} className={`${btnLight} mt-3`}>
                Start directly
              </button>
            ) : (
              <div className="mt-3 space-y-3">
                <select value={directTrainer} onChange={(e) => setDirectTrainer(e.target.value)} className={input}>
                  <option value="">Trainer (optional, can be set with the first session)</option>
                  {trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.location ? ` — ${t.location}` : ""}
                    </option>
                  ))}
                </select>

                <div className="flex gap-2">
                  <button type="button" disabled={Boolean(busy)} onClick={() => start("returning")} className={btn}>
                    {spinner("start")}Confirm, start package
                  </button>

                  <button type="button" onClick={() => setShowDirect(false)} className={btnLight}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {messages}
      </div>
    );
  }

  /* ------------------------------ running package ------------------------------ */

  const attempts = enrollment.attempts || [];
  const openAttempt = attempts.find((a) => a.status === "Scheduled") || null;
  const openBooking = openAttempt ? bookings.find((b) => b.bookingId === openAttempt.bookingId) : null;

  const isTrial = enrollment.status === "Trial";
  const isActive = enrollment.status === "Active";
  const canSchedule = (isTrial && !openAttempt && attemptsLeft > 0) || isActive;

  const availableTrainers = trainers.filter((t) => !blockedTrainerIds.includes(t.id));
  const fixedTrainerId = isActive ? enrollment.trainerId : null;

  const maxAttempts = enrollment.maxAttempts || 3;
  const used = maxAttempts - attemptsLeft;

  return (
    <div className={box}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-black">Package</h2>
        <StatusBadge status={enrollment.status} />
      </div>

      <p className="mt-1 text-sm text-gray-500">
        {enrollment.packageName} ·{" "}
        {enrollment.startMode === "direct" ? "Returning customer" : "New customer (trial first)"}
        {enrollment.trainerName ? ` · Trainer: ${enrollment.trainerName}` : ""}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-gray-50 p-3">
          <p className="text-xs text-gray-500">Sessions used</p>
          <p className="font-semibold text-black">
            {enrollment.sessionsUsed}
            {enrollment.sessionsTotal ? ` / ${enrollment.sessionsTotal}` : ""}
          </p>
        </div>

        <div className="rounded-xl bg-gray-50 p-3">
          <p className="text-xs text-gray-500">Trainers tried</p>
          <p className="font-semibold text-black">
            {enrollment.startMode === "direct" ? "Not needed" : `${used} rejected of ${maxAttempts} allowed`}
          </p>
        </div>
      </div>

      {/* Trainer attempts */}
      {attempts.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold text-black">Trainer attempts</p>

          <div className="space-y-2">
            {attempts.map((attempt) => (
              <div
                key={attempt.bookingId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-black">
                    {attempt.trainerName || attempt.trainerId}
                  </p>

                  {attempt.reason && <p className="mt-0.5 text-xs text-gray-500">{attempt.reason}</p>}
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    ATTEMPT_STYLE[attempt.status] || "bg-gray-100 text-gray-600"
                  }`}
                >
                  {attempt.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Open intro session and the customer's verdict */}
      {isTrial && openAttempt && openBooking && (
        <div className="mt-5 rounded-xl border border-wellness/20 bg-wellness/5 p-4">
          <p className="text-sm font-semibold text-wellness-dark">
            Intro session with {openAttempt.trainerName || openAttempt.trainerId}
          </p>

          <p className="mt-1 text-xs text-wellness-dark">
            {openBooking.date} · {openBooking.time} · {openBooking.status}
          </p>

          <BookingStatusActions booking={openBooking} />

          {openBooking.status === "Completed" ? (
            <div className="mt-4 border-t border-wellness/20 pt-4">
              <p className="text-sm font-semibold text-wellness-dark">What did the customer say?</p>

              {verdictFor !== openBooking.bookingId ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => feedback(openBooking.bookingId, "approved")}
                    className={btn}
                  >
                    {spinner("feedback")}Happy, start the package
                  </button>

                  <button type="button" onClick={() => setVerdictFor(openBooking.bookingId)} className={btnLight}>
                    Not happy with this trainer
                  </button>
                </div>
              ) : (
                <div className="mt-2 space-y-3">
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why was the customer not happy? (helps us improve)"
                    className={input}
                  />

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => feedback(openBooking.bookingId, "rejected")}
                      className={btn}
                    >
                      {spinner("feedback")}Record, try another trainer
                    </button>

                    <button type="button" onClick={() => setVerdictFor("")} className={btnLight}>
                      Back
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-wellness-dark">
              After the session happens, mark it completed. Then you can record the customer&apos;s feedback.
            </p>
          )}
        </div>
      )}

      {/* Schedule the next session */}
      {canSchedule && (
        <div className="mt-5 space-y-3 border-t border-gray-100 pt-5">
          <p className="text-sm font-semibold text-black">
            {isTrial
              ? `Schedule intro session (trainer ${used + 1} of ${maxAttempts})`
              : "Schedule a package session"}
          </p>

          {fixedTrainerId ? (
            <p className="rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
              Trainer: <span className="font-medium text-black">{enrollment.trainerName}</span>
            </p>
          ) : (
            <select value={trainerId} onChange={(e) => setTrainerId(e.target.value)} className={input}>
              <option value="">Select trainer</option>
              {availableTrainers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.location ? ` — ${t.location}` : ""}
                </option>
              ))}
            </select>
          )}

          {isTrial ? (
            <SlotPicker leadId={lead.leadId} options={slotOptions} value={slot} onChange={setSlot} />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <input type="date" min={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} className={input} />
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={input} />
            </div>
          )}

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes for the trainer (optional)"
            className={input}
          />

          <button
            type="button"
            disabled={Boolean(busy) || (isTrial ? !slot : !date || !time) || (!fixedTrainerId && !trainerId)}
            onClick={() => schedule(fixedTrainerId)}
            className={`${btn} w-full`}
          >
            {spinner("schedule")}
            {isTrial ? "Schedule intro session" : "Schedule session"}
          </button>
        </div>
      )}

      {/* Sessions */}
      {bookings.length > 0 && (
        <div className="mt-5 border-t border-gray-100 pt-5">
          <p className="mb-2 text-sm font-semibold text-black">Sessions</p>

          <div className="space-y-2">
            {bookings.map((booking) => (
              <div key={booking.bookingId} className="rounded-xl border border-gray-200 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-black">
                      {KIND_LABEL[booking.kind] || "Session"} · {booking.trainerName}
                    </p>

                    <p className="mt-0.5 text-xs text-gray-500">
                      {booking.date} · {booking.time}
                    </p>
                  </div>

                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
                    {booking.status}
                  </span>
                </div>

                {booking.kind === "package-session" && <BookingStatusActions booking={booking} />}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Refund review */}
      {(isTrial || isActive) && (
        <div className="mt-5 border-t border-gray-100 pt-5">
          {!showRefund ? (
            <button type="button" onClick={() => setShowRefund(true)} className="text-xs font-semibold text-gray-500 underline hover:text-black">
              Customer wants a refund? Send to refund review
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-black">Send to refund review</p>

              <textarea
                rows={3}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason (required). Admin decides the refund amount."
                className={input}
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={Boolean(busy) || !refundReason.trim()}
                  onClick={refundReview}
                  className={btn}
                >
                  {spinner("refund")}Send to admin
                </button>

                <button type="button" onClick={() => setShowRefund(false)} className={btnLight}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {enrollment.status === "Refund Review" && (
        <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {enrollment.refund?.status === "Processing"
            ? "The refund is being processed."
            : enrollment.refund?.status === "Failed"
              ? "The last refund attempt failed. Admin will retry."
              : "Waiting for admin to decide the refund."}
          {enrollment.refund?.reason ? ` Reason: ${enrollment.refund.reason}` : ""}
        </p>
      )}

      {enrollment.status === "Refunded" && (
        <p className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
          Refunded
          {enrollment.refund?.amount ? ` ₹${(enrollment.refund.amount / 100).toLocaleString("en-IN")}` : ""}.
        </p>
      )}

      {messages}
    </div>
  );
}
