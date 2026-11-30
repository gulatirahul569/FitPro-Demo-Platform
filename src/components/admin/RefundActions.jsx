"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

const input =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-black focus:outline-none";
const btn =
  "rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-60";
const btnLight =
  "rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:border-black disabled:opacity-60";

// Admin decision for one package in Refund Review.
// paidRupees is what the customer paid; the refund can never be higher.
export default function RefundActions({ enrollmentId, paidRupees, refundStatus }) {
  const router = useRouter();

  const [mode, setMode] = useState(""); // "" | "refund" | "reopen"
  const [amount, setAmount] = useState(String(paidRupees));
  const [note, setNote] = useState("");
  const [extra, setExtra] = useState("1");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const processing = refundStatus === "Processing";

  async function send(payload) {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const res = await fetch(`/api/admin/refunds/${encodeURIComponent(enrollmentId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        router.refresh();
        return;
      }

      setMode("");
      router.refresh();
    } catch {
      setError("Network error. Check the payment status before trying again.");
    } finally {
      setBusy(false);
    }
  }

  function confirmRefund() {
    const value = Number(amount);

    if (!window.confirm(`Refund ₹${value.toLocaleString("en-IN")} to the customer? This cannot be undone.`)) {
      return;
    }

    send({ action: "refund", amount: value, note });
  }

  if (processing) {
    return (
      <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
        A refund is being processed. If this stays here for more than a few minutes, check the
        payment in the Razorpay dashboard before doing anything else.
      </p>
    );
  }

  return (
    <div className="mt-4">
      {mode === "" && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode("refund")} className={btn}>
            {refundStatus === "Failed" ? "Retry refund" : "Refund the customer"}
          </button>

          <button type="button" onClick={() => setMode("reopen")} className={btnLight}>
            Give another trainer attempt instead
          </button>
        </div>
      )}

      {mode === "refund" && (
        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">Refund amount (₹)</label>

            <input
              type="number"
              min="1"
              max={paidRupees}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={input}
            />

            <p className="mt-1 text-xs text-gray-400">
              The customer paid ₹{paidRupees.toLocaleString("en-IN")}. Apply the company refund policy
              to decide the amount.
            </p>
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note for the record (optional)"
            className={input}
          />

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !(Number(amount) > 0) || Number(amount) > paidRupees}
              onClick={confirmRefund}
              className={btn}
            >
              {busy && <Loader2 size={15} className="mr-2 inline animate-spin" />}
              Send refund
            </button>

            <button type="button" disabled={busy} onClick={() => setMode("")} className={btnLight}>
              Back
            </button>
          </div>
        </div>
      )}

      {mode === "reopen" && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-semibold">Extra attempts</label>

              <select value={extra} onChange={(e) => setExtra(e.target.value)} className={input}>
                <option value="1">1</option>
                <option value="2">2</option>
                <option value="3">3</option>
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why is the customer getting another attempt? (required)"
            className={input}
          />

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !reason.trim()}
              onClick={() => send({ action: "reopen", extraAttempts: Number(extra), reason })}
              className={btn}
            >
              {busy && <Loader2 size={15} className="mr-2 inline animate-spin" />}
              Reopen trial
            </button>

            <button type="button" disabled={busy} onClick={() => setMode("")} className={btnLight}>
              Back
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
