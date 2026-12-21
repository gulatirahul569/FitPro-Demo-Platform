"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import CustomerOnboardingForm from "@/components/onboarding/CustomerOnboardingForm";

export default function UserOnboardingPage() {
  const [loading, setLoading] = useState(true);
  const [pendingLeads, setPendingLeads] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/user/onboarding");
        if (res.ok) {
          const data = await res.json();
          const list = data.pendingLeads || [];
          setPendingLeads(list);
          if (list[0]) setSelectedLeadId(list[0].leadId);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-black" />
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-green-600" />
        <h1 className="mt-4 text-xl font-bold text-black">Onboarding completed</h1>
        <p className="mt-2 text-sm text-gray-600">
          Your details are saved and verified. Our team will follow up shortly.
        </p>
        <Link
          href={FEATURES.customerPackagePage ? "/user/package" : "/user/dashboard"}
          className="mt-5 inline-block rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white"
        >
          {FEATURES.customerPackagePage ? "View my package" : "Back to Dashboard"}
        </Link>
      </div>
    );
  }

  const activeLead = pendingLeads.find((l) => l.leadId === selectedLeadId) || pendingLeads[0];

  return (
    <div>
      <Link
        href="/user/dashboard"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-black"
      >
        <ArrowLeft size={16} /> Back to dashboard
      </Link>

      <h1 className="mb-1 text-2xl font-bold text-black">Complete your onboarding</h1>
      <p className="mb-6 text-sm text-gray-500">
        Verify your identity and share health notes before your sessions begin.
      </p>

      {!activeLead ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          You have no pending onboarding requests.
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          {pendingLeads.length > 1 && (
            <div className="mb-4">
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Select package request
              </label>
              <select
                value={activeLead.leadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              >
                {pendingLeads.map((l) => (
                  <option key={l.leadId} value={l.leadId}>
                    {l.packageName} ({l.leadId})
                  </option>
                ))}
              </select>
            </div>
          )}

          <CustomerOnboardingForm
            key={activeLead.leadId}
            endpoint="/api/user/onboarding"
            extraFields={{ leadId: activeLead.leadId }}
            prefill={{
              fullName: activeLead.name,
              phone: activeLead.phone,
              email: activeLead.email,
              address: activeLead.address,
              pinCode: activeLead.pinCode,
              goal: activeLead.goal,
            }}
            onSuccess={() => setDone(true)}
          />
        </div>
      )}
    </div>
  );
}
