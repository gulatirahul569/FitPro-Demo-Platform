import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { FEATURES } from "@/lib/features";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { listComplianceTrainers } from "@/lib/models/trainerProfile";
import { getActiveStrikes, getPoliceCountdown } from "@/lib/trainerStrikeRules";
import { STAGE_LABELS } from "@/lib/trainerStageRules";

export default async function AdminCompliancePage() {
  if (!FEATURES.trainerVerification) {
    notFound();
  }

  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    redirect("/login");
  }

  const trainers = await listComplianceTrainers();
  const now = new Date();
  const soonCutoffMs = now.getTime() + 30 * 24 * 60 * 60 * 1000;

  const pendingIdentity = trainers.filter(
    (t) =>
      t.onboardingStage === "onboarding_submitted" ||
      (t.verification?.selfieFileId && t.verification?.selfieStatus === "pending")
  );

  const pendingPolice = trainers.filter(
    (t) => t.verification?.policeFileId && t.verification?.policeStatus === "pending"
  );

  const attentionList = trainers.filter((t) => {
    const v = t.verification || {};
    const clock = getPoliceCountdown(t, now);
    const selfieExpiring =
      v.selfieExpiresAt && new Date(v.selfieExpiresAt).getTime() <= soonCutoffMs;
    const policeExpiring =
      v.policeExpiresAt && new Date(v.policeExpiresAt).getTime() <= soonCutoffMs;
    const activeStrikes = getActiveStrikes(t);
    return (
      clock.active ||
      selfieExpiring ||
      policeExpiring ||
      activeStrikes.length > 0 ||
      Boolean(t.suspendedAt)
    );
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-black">Trainer Compliance &amp; Verification</h1>
        <p className="mt-1 text-sm text-gray-500">
          Monitor pending KYC submissions, 30-day police clearance deadlines, 6-month renewals, and
          compliance strikes.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Pending ID Reviews
          </div>
          <div className="mt-2 text-3xl font-bold text-black">{pendingIdentity.length}</div>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Pending Police Reviews
          </div>
          <div className="mt-2 text-3xl font-bold text-black">{pendingPolice.length}</div>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Expiring / Flagged
          </div>
          <div className="mt-2 text-3xl font-bold text-amber-600">{attentionList.length}</div>
        </div>
      </div>

      <QueueSection
        title="Pending Identity Verification"
        emptyText="No trainers waiting for identity verification."
        items={pendingIdentity}
      />

      <QueueSection
        title="Pending Police Clearance Review"
        emptyText="No police clearance uploads waiting for review."
        items={pendingPolice}
      />

      <QueueSection
        title="Deadlines, Renewals & Active Strikes"
        emptyText="All active trainers are currently compliant."
        items={attentionList}
        showDetails
      />
    </div>
  );
}

function QueueSection({ title, emptyText, items, showDetails = false }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
      <div className="border-b border-gray-100 bg-gray-50 px-6 py-3.5 text-sm font-bold text-black">
        {title} ({items.length})
      </div>
      {items.length === 0 ? (
        <div className="p-6 text-center text-sm text-gray-500">{emptyText}</div>
      ) : (
        <div className="divide-y divide-gray-100">
          {items.map((t) => {
            const v = t.verification || {};
            const clock = getPoliceCountdown(t);
            const activeStrikes = getActiveStrikes(t);

            return (
              <div
                key={t.userId}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
              >
                <div>
                  <div className="font-semibold text-black text-sm">{t.name || t.userId}</div>
                  <div className="text-xs text-gray-500">{t.email}</div>
                  {showDetails && (
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      {t.suspendedAt && (
                        <span className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                          <AlertTriangle className="h-3 w-3" /> Suspended
                        </span>
                      )}
                      {clock.active && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                          <Clock className="h-3 w-3" /> Police due in {clock.daysLeft}d
                        </span>
                      )}
                      {v.selfieExpiresAt && (
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-700">
                          Selfie exp: {new Date(v.selfieExpiresAt).toLocaleDateString("en-IN")}
                        </span>
                      )}
                      {v.policeExpiresAt && (
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-700">
                          Police exp: {new Date(v.policeExpiresAt).toLocaleDateString("en-IN")}
                        </span>
                      )}
                      {activeStrikes.length > 0 && (
                        <span className="rounded bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                          {activeStrikes.length} active strike(s)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700">
                    {t.eligibility?.eligible ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 text-gray-400" />
                    )}
                    {STAGE_LABELS[t.onboardingStage] || t.onboardingStage || "legacy"}
                  </span>
                  <Link
                    href={`/admin/trainers/${t.userId}`}
                    className="rounded-lg bg-black px-3.5 py-2 text-xs font-semibold text-white hover:bg-gray-800"
                  >
                    Review KYC
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
