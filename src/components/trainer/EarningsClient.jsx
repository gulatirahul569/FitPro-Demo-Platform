"use client";

import { useEffect, useState } from "react";
import { Loader2, Wallet, History } from "lucide-react";

export default function EarningsClient() {
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const res = await fetch("/api/trainer/earnings");
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Failed to load earnings.");
        }
        if (!ignore) {
          setPayouts(data.payouts || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(err?.message || "Failed to load earnings.");
          setPayouts([]);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, []);

  const totalDue = payouts.filter((p) => p.status === "due").reduce((sum, p) => sum + p.amount, 0);
  const totalPaid = payouts.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-500 text-sm">
        <Loader2 className="animate-spin mr-2" size={16} /> Loading earnings...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
            <Wallet size={14} /> Total Due
          </div>
          <div className="text-3xl font-bold text-black">₹{(totalDue / 100).toLocaleString("en-IN")}</div>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
            <History size={14} /> Total Paid
          </div>
          <div className="text-3xl font-bold text-black">₹{(totalPaid / 100).toLocaleString("en-IN")}</div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
        <div className="border-b border-gray-100 bg-gray-50 px-6 py-3.5 text-sm font-bold text-black">
          Payout History
        </div>
        {payouts.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">No payout records.</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {payouts.map((p) => (
              <div key={p.payoutId} className="flex items-center justify-between px-6 py-4">
                <div>
                  <div className="font-semibold text-black text-sm">
                    {p.type === "session" ? "Session Payout" : "Monthly Fixed"}
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Date(p.createdAt).toLocaleDateString("en-IN")} · {p.payoutId}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-black">₹{(p.amount / 100).toLocaleString("en-IN")}</div>
                  <div className={`text-xs font-semibold capitalize ${p.status === "paid" ? "text-emerald-700" : "text-amber-700"}`}>
                    {p.status}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
