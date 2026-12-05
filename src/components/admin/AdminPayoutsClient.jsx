"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

export default function AdminPayoutsClient({ initialPayouts }) {
  const router = useRouter();
  const [payouts, setPayouts] = useState(initialPayouts || []);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function handleAction(payoutId, action) {
    setBusyId(payoutId);
    setError("");
    try {
      const res = await fetch(`/api/admin/payouts/${payoutId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      setPayouts((prev) =>
        prev.map((p) => (p.payoutId === payoutId ? data.payout : p))
      );
      router.refresh();
    } catch {
      setError("Network error updating payout.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
        <div className="border-b border-gray-100 bg-gray-50 px-6 py-3.5 text-sm font-bold text-black">
          All Trainer Payout Records ({payouts.length})
        </div>
        {payouts.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">No payout records found.</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {payouts.map((p) => (
              <div key={p.payoutId} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div>
                  <div className="font-semibold text-black text-sm">
                    {p.type === "session" ? `Session Payout (${p.bookingId})` : `Monthly Fixed (${p.monthKey})`}
                  </div>
                  <div className="text-xs text-gray-500">
                    Trainer: {p.trainerId} · {new Date(p.createdAt).toLocaleDateString("en-IN")}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-bold text-black text-sm">
                      ₹{(p.amount / 100).toLocaleString("en-IN")}
                    </div>
                    <div className={`text-xs font-semibold uppercase ${p.status === "paid" ? "text-emerald-700" : p.status === "void" ? "text-red-600" : "text-amber-700"}`}>
                      {p.status}
                    </div>
                  </div>

                  {p.status === "due" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === p.payoutId}
                        onClick={() => handleAction(p.payoutId, "pay")}
                        className="inline-flex items-center gap-1 rounded-xl bg-black px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
                      >
                        {busyId === p.payoutId && <Loader2 size={12} className="animate-spin" />}
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        disabled={busyId === p.payoutId}
                        onClick={() => handleAction(p.payoutId, "void")}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                      >
                        Void
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
