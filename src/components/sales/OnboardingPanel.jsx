"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, ExternalLink, Loader2, ShieldCheck, UserCheck } from "lucide-react";
import CustomerOnboardingForm from "@/components/onboarding/CustomerOnboardingForm";

const STATUS_BADGES = {
  not_started: { label: "Not started", cls: "bg-gray-100 text-gray-600" },
  pending: { label: "Link sent (pending)", cls: "bg-yellow-50 text-yellow-700" },
  complete: { label: "Onboarding complete", cls: "bg-green-50 text-green-700" },
};

const MATCH_BADGES = {
  new: { label: "New customer (no match)", cls: "bg-gray-100 text-gray-700" },
  returning: { label: "Returning customer (match found)", cls: "bg-wellness/10 text-wellness-dark" },
  possible: { label: "Possible match: awaiting admin", cls: "bg-amber-50 text-amber-800" },
};

export default function OnboardingPanel({
  lead, // { leadId, name, phone, email, address, pinCode, goal, onboardingStatus, matchStatus, aadhaarMasked }
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [linkInfo, setLinkInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showFill, setShowFill] = useState(false);
  const [error, setError] = useState("");

  const statusKey = lead.onboardingStatus || "not_started";
  const statusBadge = STATUS_BADGES[statusKey] || STATUS_BADGES.not_started;
  const matchBadge = lead.matchStatus ? MATCH_BADGES[lead.matchStatus] : null;

  async function generateLink() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/sales/leads/${encodeURIComponent(lead.leadId)}/onboarding`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not generate onboarding link.");
        return;
      }
      setLinkInfo(data);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl() {
    if (!linkInfo?.url) return;
    await navigator.clipboard.writeText(linkInfo.url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-black" />
          <h2 className="text-lg font-semibold text-black">Customer onboarding</h2>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusBadge.cls}`}>
          {statusBadge.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {matchBadge && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${matchBadge.cls}`}>
            <UserCheck size={12} />
            {matchBadge.label}
          </span>
        )}
        {lead.aadhaarMasked && (
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
            Aadhaar: {lead.aadhaarMasked}
          </span>
        )}
      </div>

      {statusKey !== "complete" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={generateLink}
            className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {statusKey === "pending" ? "Resend onboarding link" : "Start onboarding"}
          </button>

          <button
            type="button"
            onClick={() => setShowFill((v) => !v)}
            className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:border-black"
          >
            {showFill ? "Hide form" : "Fill on behalf"}
          </button>
        </div>
      )}

      {linkInfo?.url && (
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs">
          <p className="font-semibold text-black">One-time onboarding link (valid 7 days)</p>
          <p className="mt-1 break-all text-gray-600">{linkInfo.url}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyUrl}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-semibold text-gray-700 hover:border-black"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy link"}
            </button>
            {linkInfo.whatsappUrl && (
              <a
                href={linkInfo.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 font-semibold text-white hover:bg-green-700"
              >
                Send on WhatsApp
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      )}

      {showFill && statusKey !== "complete" && (
        <div className="mt-5 border-t border-gray-100 pt-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
            Fill onboarding on behalf of customer
          </p>
          <CustomerOnboardingForm
            endpoint={`/api/sales/leads/${encodeURIComponent(lead.leadId)}/onboarding/fill`}
            prefill={{
              fullName: lead.name,
              phone: lead.phone,
              email: lead.email,
              address: lead.address,
              pinCode: lead.pinCode,
              goal: lead.goal,
            }}
            submitLabel="Save onboarding on behalf"
            onSuccess={() => {
              setShowFill(false);
              router.refresh();
            }}
          />
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
      )}
    </div>
  );
}
