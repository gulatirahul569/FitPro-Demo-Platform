"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

const inputClass =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none";

export default function CustomerOverrideActions({ customerId, currentDob, currentLast4, currentName, leads = [] }) {
  const router = useRouter();
  const [dob, setDob] = useState(currentDob || "");
  const [aadhaarLast4, setAadhaarLast4] = useState(currentLast4 || "");
  const [name, setName] = useState(currentName || "");
  const [keyReason, setKeyReason] = useState("");

  const [leadId, setLeadId] = useState(leads.find((l) => !l.enrollmentId)?.leadId || "");
  const [customerType, setCustomerType] = useState("returning");
  const [leadReason, setLeadReason] = useState("");

  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submitKeyOverride(e) {
    e.preventDefault();
    if (busy) return;
    setBusy("key");
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/customers/${encodeURIComponent(customerId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "override-lookup-key",
          dob,
          aadhaarLast4,
          name,
          reason: keyReason,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Override failed.");
        return;
      }
      setKeyReason("");
      setMessage("Customer lookup key hash updated and logged.");
      router.refresh();
    } catch {
      setError("Network error while updating lookup key.");
    } finally {
      setBusy("");
    }
  }

  async function submitLeadTypeOverride(e) {
    e.preventDefault();
    if (busy || !leadId) return;
    setBusy("lead");
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/customers/${encodeURIComponent(customerId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "override-lead-type",
          leadId,
          customerType,
          reason: leadReason,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Override failed.");
        return;
      }
      setLeadReason("");
      setMessage("Lead customer type overridden and logged.");
      router.refresh();
    } catch {
      setError("Network error while overriding lead type.");
    } finally {
      setBusy("");
    }
  }

  const editableLeads = leads.filter((l) => !l.enrollmentId);

  return (
    <div className="space-y-6">
      {message && <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <form onSubmit={submitKeyOverride} className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
        <h3 className="text-base font-semibold text-black">Override Lookup Key (Admin only)</h3>
        <p className="text-xs text-gray-500">
          The lookup key is frozen on creation. Override only when correcting an identity record; reason is audit-logged.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className={inputClass} />
          <input
            type="text"
            required
            maxLength={4}
            pattern="\d{4}"
            value={aadhaarLast4}
            onChange={(e) => setAadhaarLast4(e.target.value.replace(/\D/g, ""))}
            className={inputClass}
          />
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </div>
        <input
          type="text"
          required
          placeholder="Reason for overriding lookup key (required)"
          value={keyReason}
          onChange={(e) => setKeyReason(e.target.value)}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={Boolean(busy)}
          className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
        >
          {busy === "key" && <Loader2 size={13} className="animate-spin" />}
          Save key override
        </button>
      </form>

      {editableLeads.length > 0 && (
        <form onSubmit={submitLeadTypeOverride} className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
          <h3 className="text-base font-semibold text-black">Override Lead New / Returning</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className={inputClass}>
              {editableLeads.map((l) => (
                <option key={l.leadId} value={l.leadId}>
                  {l.leadId} — {l.packageName} ({l.customerType})
                </option>
              ))}
            </select>
            <select value={customerType} onChange={(e) => setCustomerType(e.target.value)} className={inputClass}>
              <option value="new">New (trial first)</option>
              <option value="returning">Returning (start directly)</option>
            </select>
          </div>
          <input
            type="text"
            required
            placeholder="Reason for override (required)"
            value={leadReason}
            onChange={(e) => setLeadReason(e.target.value)}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={Boolean(busy)}
            className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
          >
            {busy === "lead" && <Loader2 size={13} className="animate-spin" />}
            Override customer type
          </button>
        </form>
      )}
    </div>
  );
}
