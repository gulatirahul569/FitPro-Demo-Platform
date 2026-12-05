import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileText, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  getTrainerProfile,
  sanitizeTrainerProfileForRole,
} from "@/lib/models/trainerProfile";
import { STAGE_LABELS } from "@/lib/trainerStageRules";
import { getPoliceCountdown } from "@/lib/trainerStrikeRules";
import TrainerComplianceActions from "@/components/admin/TrainerComplianceActions";

export default async function AdminTrainerDetailPage({ params }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    redirect("/login");
  }

  const { userId } = await params;
  const rawProfile = await getTrainerProfile(userId);
  if (!rawProfile) notFound();

  const profile = sanitizeTrainerProfileForRole(rawProfile, "admin");
  const v = profile.verification || {};
  const eligibility = profile.eligibility || { eligible: false, reasons: [] };
  const policeClock = getPoliceCountdown(profile);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/trainers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Trainers
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-black">{profile.name || userId}</h1>
            <p className="mt-1 text-sm text-gray-500">
              {profile.email} · {profile.phone || "—"} · User ID:{" "}
              <span className="font-mono text-xs">{profile.userId}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-semibold text-black">
              Stage: {STAGE_LABELS[profile.onboardingStage] || profile.onboardingStage || "legacy"}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                eligibility.eligible
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              {eligibility.eligible ? "Eligible" : "Ineligible"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Eligibility reasons */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-base font-bold text-black">
              {eligibility.eligible ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-amber-600" />
              )}
              Eligibility Status
            </div>
            {eligibility.eligible ? (
              <p className="text-sm text-emerald-700">
                All compliance checks pass. Trainer is eligible for listing and client assignment.
              </p>
            ) : (
              <ul className="list-disc pl-5 text-xs text-red-700 space-y-1">
                {eligibility.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
            {policeClock.active && (
              <p className="text-xs text-amber-800">
                Police clock: {policeClock.daysElapsed} elapsed / {policeClock.daysLeft} day(s) left
                (due {new Date(policeClock.policeDueAt).toLocaleDateString("en-IN")}).
              </p>
            )}
          </div>

          {/* Aadhaar Extracted & Private Files */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-black">
              Aadhaar Offline e-KYC &amp; Identity Documents
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-gray-50 p-3">
                <div className="text-gray-500">Profile DOB / Gender</div>
                <div className="font-semibold text-black mt-0.5">
                  {profile.dob || "—"} · {profile.gender || "—"}
                </div>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <div className="text-gray-500">Aadhaar Verification</div>
                <div className="font-semibold text-black mt-0.5 flex items-center gap-1.5">
                  {v.aadhaarVerified ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {profile.aadhaarMasked} ({v.aadhaarSignatureStatus || "verified"})
                    </>
                  ) : (
                    "Not verified"
                  )}
                </div>
              </div>
              {v.aadhaarName && (
                <div className="rounded-xl bg-gray-50 p-3 sm:col-span-2">
                  <div className="text-gray-500">Extracted Aadhaar Details</div>
                  <div className="font-semibold text-black mt-0.5">
                    {v.aadhaarName} · DOB {v.aadhaarDob} · {v.aadhaarGender}
                  </div>
                  <div className="text-gray-600 mt-0.5">
                    {v.aadhaarAddress} {v.aadhaarPinCode ? `(${v.aadhaarPinCode})` : ""}
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              <div className="rounded-xl border border-gray-200 p-3 space-y-2">
                <div className="text-xs font-semibold text-gray-700">Aadhaar Photo</div>
                {v.aadhaarPhotoFileId ? (
                  <img
                    src={`/api/files/${encodeURIComponent(v.aadhaarPhotoFileId)}`}
                    alt="Aadhaar photo"
                    className="h-40 w-40 rounded-lg object-cover border border-gray-200"
                  />
                ) : (
                  <p className="text-xs text-gray-400">No Aadhaar photo extracted.</p>
                )}
              </div>

              <div className="rounded-xl border border-gray-200 p-3 space-y-2">
                <div className="text-xs font-semibold text-gray-700">
                  Live Selfie ({v.selfieStatus || "none"})
                </div>
                {v.selfieFileId ? (
                  <img
                    src={`/api/files/${encodeURIComponent(v.selfieFileId)}`}
                    alt="Trainer selfie"
                    className="h-40 w-40 rounded-lg object-cover border border-gray-200"
                  />
                ) : (
                  <p className="text-xs text-gray-400">No selfie uploaded.</p>
                )}
                {v.selfieExpiresAt && (
                  <p className="text-[11px] text-gray-500">
                    Expires: {new Date(v.selfieExpiresAt).toLocaleDateString("en-IN")}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {v.policeFileId && (
                <a
                  href={`/api/files/${encodeURIComponent(v.policeFileId)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-xs font-semibold text-black hover:bg-gray-100"
                >
                  <FileText className="h-3.5 w-3.5" /> Police Clearance ({v.policeStatus || "pending"})
                </a>
              )}
              {(v.certificateFileIds || []).map((cid, idx) => (
                <a
                  key={cid}
                  href={`/api/files/${encodeURIComponent(cid)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-xs font-semibold text-black hover:bg-gray-100"
                >
                  <FileText className="h-3.5 w-3.5" /> Certificate #{idx + 1}
                </a>
              ))}
              {v.resumeFileId && (
                <a
                  href={`/api/files/${encodeURIComponent(v.resumeFileId)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-xs font-semibold text-black hover:bg-gray-100"
                >
                  <FileText className="h-3.5 w-3.5" /> Application Resume
                </a>
              )}
            </div>
          </div>

          {/* Emergency Contact & Payout Info */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <h3 className="font-bold text-black text-sm mb-2">Emergency Contact</h3>
              <p className="text-gray-700">{profile.emergencyContact?.name || "—"}</p>
              <p className="text-gray-500">
                {profile.emergencyContact?.phone || "—"} ({profile.emergencyContact?.relation || "—"})
              </p>
            </div>
            <div>
              <h3 className="font-bold text-black text-sm mb-2">Payout Details</h3>
              <p className="text-gray-700 uppercase font-semibold">
                {profile.payoutDetails?.method || "Not set"}
              </p>
              {profile.payoutDetails?.upiId && (
                <p className="text-gray-600">UPI: {profile.payoutDetails.upiId}</p>
              )}
              {profile.payoutDetails?.accountNumber && (
                <p className="text-gray-600">
                  {profile.payoutDetails.bankName} · Acct {profile.payoutDetails.accountNumber} · IFSC{" "}
                  {profile.payoutDetails.ifsc}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <TrainerComplianceActions profile={profile} />
        </div>
      </div>
    </div>
  );
}
