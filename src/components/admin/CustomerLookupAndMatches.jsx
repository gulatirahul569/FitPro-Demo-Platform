"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Loader2, UserCheck, AlertTriangle, ArrowRight } from "lucide-react";

const inputClass =
  "w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none";

export default function CustomerLookupAndMatches({ initialMatches = [] }) {
  const router = useRouter();
  const [dob, setDob] = useState("");
  const [aadhaarLast4, setAadhaarLast4] = useState("");
  const [name, setName] = useState("");
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [results, setResults] = useState(null);

  const [matches, setMatches] = useState(initialMatches);
  const [busyId, setBusyId] = useState("");
  const [matchError, setMatchError] = useState("");

  async function handleLookup(e) {
    e.preventDefault();
    if (searching) return;
    setSearching(true);
    setLookupError("");
    setResults(null);
    try {
      const res = await fetch("/api/admin/customers/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dob, aadhaarLast4, name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLookupError(data.error || "No match");
        return;
      }
      setResults(data.matches || []);
    } catch {
      setLookupError("Network error. Please try again.");
    } finally {
      setSearching(false);
    }
  }

  async function handleResolve(leadId, action, customerId = "") {
    if (busyId) return;
    setBusyId(leadId);
    setMatchError("");
    try {
      const res = await fetch(`/api/admin/customers/matches/${encodeURIComponent(leadId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, customerId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMatchError(data.error || "Failed to resolve match.");
        return;
      }
      setMatches((prev) => prev.filter((m) => m.leadId !== leadId));
      router.refresh();
    } catch {
      setMatchError("Network error.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-8">
      {/* Find Customer by hidden Customer ID inputs */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <Search size={18} className="text-black" />
          <h2 className="text-lg font-semibold text-black">Find customer</h2>
        </div>
        <p className="mb-4 text-xs text-gray-500">
          Enter all three fields from the customer&apos;s verified record. Lookups are recorded in the audit log.
        </p>

        <form onSubmit={handleLookup} className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Date of birth</label>
            <input
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Aadhaar last 4 digits</label>
            <input
              type="text"
              required
              maxLength={4}
              pattern="\d{4}"
              placeholder="4558"
              value={aadhaarLast4}
              onChange={(e) => setAadhaarLast4(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Full name</label>
            <input
              type="text"
              required
              placeholder="Rahul Gupta"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={searching}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {searching && <Loader2 size={15} className="animate-spin" />}
              Search
            </button>
          </div>
        </form>

        {lookupError && (
          <p className="mt-4 rounded-lg bg-gray-100 px-4 py-3 text-sm font-medium text-gray-700">
            {lookupError}
          </p>
        )}

        {Array.isArray(results) && results.length > 0 && (
          <div className="mt-5 space-y-3 border-t border-gray-100 pt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              {results.length} matching customer{results.length === 1 ? "" : "s"}
            </p>
            {results.map((c) => (
              <div
                key={c.customerId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-4"
              >
                <div>
                  <p className="font-semibold text-black">{c.fullName}</p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {c.customerId} · {c.phoneE164 || c.phone} · {c.email} · {c.aadhaarMasked}
                  </p>
                  {c.refundedFlag && (
                    <span className="mt-1 inline-block rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                      Previous Refunded Package
                    </span>
                  )}
                </div>
                <Link
                  href={`/admin/customers/${encodeURIComponent(c.customerId)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-black hover:border-black"
                >
                  Open timeline <ArrowRight size={13} />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Possible match queue */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <AlertTriangle size={18} className="text-amber-600" />
          <h2 className="text-lg font-semibold text-black">
            Possible matches queue ({matches.length})
          </h2>
        </div>

        {matchError && (
          <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{matchError}</p>
        )}

        {matches.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-400">
            No possible customer matches awaiting review.
          </p>
        ) : (
          <div className="space-y-4">
            {matches.map((item) => (
              <div key={item.leadId} className="rounded-xl border border-amber-200 bg-amber-50/40 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-black">
                      Incoming submission: {item.draft?.fullName || item.leadName}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-600">
                      Lead{" "}
                      <Link href={`/sales/leads/${item.leadId}`} className="font-medium underline">
                        {item.leadId}
                      </Link>{" "}
                      · {item.packageName} · Phone: {item.draft?.phoneE164 || item.leadPhone} · Email:{" "}
                      {item.draft?.email || item.leadEmail}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === item.leadId}
                    onClick={() => handleResolve(item.leadId, "unlink")}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:border-black disabled:opacity-60"
                  >
                    Unlink & create new customer
                  </button>
                </div>

                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Existing customer candidates (same lookup key)
                  </p>
                  {item.candidates.map((cand) => (
                    <div
                      key={cand.customerId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-black">
                          {cand.fullName} ({cand.customerId})
                        </p>
                        <p className="mt-0.5 text-gray-500">
                          Phone: {cand.phoneE164 || cand.phone} · Email: {cand.email} · DOB: {cand.dob} ·{" "}
                          {cand.aadhaarMasked}
                        </p>
                        <p className="mt-1 text-gray-600">
                          History: {cand.enrollmentCount} package(s) ·{" "}
                          {cand.hasApprovedTrainer ? "Has approved trainer (Returning)" : "No approved trainer (New)"}
                          {cand.hasRefunded ? " · Refunded before" : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/customers/${encodeURIComponent(cand.customerId)}`}
                          className="rounded-lg border border-gray-200 px-3 py-1.5 font-semibold text-gray-700 hover:border-black"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === item.leadId}
                          onClick={() => handleResolve(item.leadId, "confirm", cand.customerId)}
                          className="inline-flex items-center gap-1 rounded-lg bg-black px-3 py-1.5 font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
                        >
                          <UserCheck size={13} />
                          Confirm link
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
