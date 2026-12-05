"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Ban, CheckCircle2, Loader2, ShieldCheck, Trash2, XCircle } from "lucide-react";

export default function TrainerComplianceActions({ profile }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const [mismatchOnReject, setMismatchOnReject] = useState(false);

  const [strikeType, setStrikeType] = useState("details_mismatch");
  const [strikeReason, setStrikeReason] = useState("");
  const [removalNotes, setRemovalNotes] = useState({});

  async function callVerify(payload, okText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/trainers/${profile.userId}/verification`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Update failed.");
        return;
      }
      setMessage(okText);
      router.refresh();
    } catch {
      setError("Network error updating verification.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddStrike(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/trainers/${profile.userId}/strikes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: strikeType, reason: strikeReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not record strike.");
        return;
      }
      setStrikeReason("");
      setMessage("Strike recorded.");
      router.refresh();
    } catch {
      setError("Network error recording strike.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveStrike(strikeId) {
    const note = String(removalNotes[strikeId] || "").trim();
    if (!note) {
      setError("Please enter a written note before removing a strike.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/trainers/${profile.userId}/strikes`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strikeId, note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not remove strike.");
        return;
      }
      setMessage("Strike marked as removed.");
      router.refresh();
    } catch {
      setError("Network error removing strike.");
    } finally {
      setBusy(false);
    }
  }

  const strikes = profile.strikes || [];
  const isSuspended = Boolean(profile.suspendedAt) || profile.onboardingStage === "suspended";

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-bold text-black">Verification Controls</h2>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            {message}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">
            Review / Rejection / Suspension Note
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason or instructions shown to trainer..."
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
          />
        </div>

        <div className="space-y-2 border-t border-gray-100 pt-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Identity &amp; Live Selfie (6-Month Validity)
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                callVerify(
                  { target: "identity", decision: "approved" },
                  "Identity & selfie verified (valid 6 months, 30-day police clock started)."
                )
              }
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve ID
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                callVerify(
                  { target: "identity", decision: "rejected", reason, mismatch: mismatchOnReject },
                  "Identity rejected."
                )
              }
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject ID
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={mismatchOnReject}
              onChange={(e) => setMismatchOnReject(e.target.checked)}
              className="rounded border-gray-300"
            />
            Also add <code>details_mismatch</code> strike if rejecting
          </label>
        </div>

        <div className="space-y-2 border-t border-gray-100 pt-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Police Clearance (6-Month Validity)
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                callVerify(
                  { target: "police", decision: "approved" },
                  "Police clearance approved (6 months validity)."
                )
              }
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-black py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Approve Police
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                callVerify(
                  { target: "police", decision: "rejected", reason },
                  "Police clearance rejected."
                )
              }
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject Police
            </button>
          </div>
        </div>

        <div className="border-t border-gray-100 pt-3">
          {isSuspended ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                callVerify({ target: "reinstate", reason }, "Trainer reinstated.")
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Reinstate Trainer
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                callVerify({ target: "suspend", reason }, "Trainer suspended and delisted.")
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Ban className="h-3.5 w-3.5" /> Suspend &amp; Delist Trainer
            </button>
          )}
        </div>
      </div>

      {/* Strikes card */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2 text-base font-bold text-black">
          <AlertTriangle className="h-4 w-4 text-amber-600" /> Compliance Strikes
        </div>

        <form onSubmit={handleAddStrike} className="space-y-2">
          <select
            value={strikeType}
            onChange={(e) => setStrikeType(e.target.value)}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
          >
            <option value="details_mismatch">details_mismatch (flags &amp; pauses onboarding)</option>
            <option value="police_overdue">police_overdue (auto-delists &amp; suspends)</option>
            <option value="expiry_overdue">expiry_overdue (auto-delists &amp; suspends)</option>
          </select>
          <input
            type="text"
            required
            value={strikeReason}
            onChange={(e) => setStrikeReason(e.target.value)}
            placeholder="Reason for strike..."
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
          />
          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Record Strike
          </button>
        </form>

        <div className="space-y-2 border-t border-gray-100 pt-3">
          {strikes.length === 0 ? (
            <p className="text-xs text-gray-400">No strikes recorded.</p>
          ) : (
            strikes.map((s) => (
              <div
                key={s.strikeId}
                className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                  s.active !== false
                    ? "border-red-200 bg-red-50 text-red-900"
                    : "border-gray-200 bg-gray-50 text-gray-500"
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="font-mono">{s.type}</span>
                  <span>{s.active !== false ? "Active" : "Removed"}</span>
                </div>
                <p>{s.reason}</p>
                <p className="text-[11px] opacity-75">
                  By {s.actorName} · {s.date ? new Date(s.date).toLocaleDateString("en-IN") : ""}
                </p>

                {s.active !== false ? (
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      value={removalNotes[s.strikeId] || ""}
                      onChange={(e) =>
                        setRemovalNotes((prev) => ({ ...prev, [s.strikeId]: e.target.value }))
                      }
                      placeholder="Required removal note..."
                      className="flex-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] text-black"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveStrike(s.strikeId)}
                      className="inline-flex items-center gap-1 rounded-lg bg-black px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Trash2 className="h-3 w-3" /> Remove
                    </button>
                  </div>
                ) : (
                  s.removalNote && (
                    <p className="text-[11px] italic">
                      Removed by {s.removedByName}: {s.removalNote}
                    </p>
                  )
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
