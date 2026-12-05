"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { STAGE_LABELS } from "@/lib/trainerStageRules";
import { getActiveStrikes, getPoliceCountdown } from "@/lib/trainerStrikeRules";
import { isTrainerProfileComplete } from "@/lib/trainerEligibility";
import { MAX_PRIVATE_FILE_BYTES } from "@/lib/fileValidation";

const CONSENT_TEXT =
  "I consent to KP WELLORA collecting and verifying my Aadhaar offline e-KYC data, live selfie, certificates, police clearance, emergency contact, and payout details for trainer onboarding and platform safety.";

export default function TrainerOnboardingClient({ initialProfile, userName = "" }) {
  const [profile, setProfile] = useState(initialProfile || {});
  const [fullName, setFullName] = useState(initialProfile?.name || userName || "");
  const [dob, setDob] = useState("");
  const [shareCode, setShareCode] = useState("");
  const [aadhaarFile, setAadhaarFile] = useState(null);
  const [selfieFile, setSelfieFile] = useState(null);
  const [certFiles, setCertFiles] = useState([]);
  const [policeFile, setPoliceFile] = useState(null);
  const [consentAccepted, setConsentAccepted] = useState(Boolean(initialProfile?.consentAt));

  const [busyTask, setBusyTask] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const v = profile.verification || {};
  const stage = profile.onboardingStage || "onboarding";
  const activeStrikes = getActiveStrikes(profile);
  const policeClock = getPoliceCountdown(profile);
  const profileComplete = isTrainerProfileComplete({
    ...profile,
    dob: profile.hasDob ? "1990-01-01" : "",
  });

  function clearFeedback() {
    setError("");
    setSuccess("");
  }

  async function uploadAadhaar(e) {
    e.preventDefault();
    clearFeedback();
    if (!aadhaarFile) {
      setError("Please select your Aadhaar Paperless Offline e-KYC ZIP file.");
      return;
    }
    if (aadhaarFile.size > MAX_PRIVATE_FILE_BYTES) {
      setError("ZIP file exceeds 4 MB.");
      return;
    }
    if (!profile.hasDob && !dob) {
      setError("Please enter your date of birth matching your Aadhaar.");
      return;
    }

    setBusyTask("aadhaar");
    try {
      const fd = new FormData();
      fd.append("zip", aadhaarFile);
      fd.append("shareCode", shareCode);
      fd.append("fullName", fullName);
      if (dob) fd.append("dob", dob);

      const res = await fetch("/api/trainer/onboarding/aadhaar", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Aadhaar verification failed.");
        return;
      }
      setProfile(data.profile);
      setShareCode("");
      setSuccess("Aadhaar offline e-KYC verified cleanly!");
    } catch {
      setError("Network error verifying Aadhaar ZIP.");
    } finally {
      setBusyTask("");
    }
  }

  async function uploadSelfie(e) {
    e.preventDefault();
    clearFeedback();
    if (!selfieFile) {
      setError("Please choose a clear selfie photo (JPG, PNG, or WebP).");
      return;
    }
    if (selfieFile.size > MAX_PRIVATE_FILE_BYTES) {
      setError("Selfie file exceeds 4 MB.");
      return;
    }

    setBusyTask("selfie");
    try {
      const fd = new FormData();
      fd.append("selfie", selfieFile);
      const res = await fetch("/api/trainer/onboarding/selfie", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to upload selfie.");
        return;
      }
      setProfile(data.profile);
      setSuccess("Live selfie uploaded for admin review.");
    } catch {
      setError("Network error uploading selfie.");
    } finally {
      setBusyTask("");
    }
  }

  async function uploadCertificates(e) {
    e.preventDefault();
    clearFeedback();
    if (!certFiles.length) {
      setError("Please select certificate file(s) to upload.");
      return;
    }
    setBusyTask("certs");
    try {
      const fd = new FormData();
      for (const file of certFiles) fd.append("certificates", file);
      const res = await fetch("/api/trainer/onboarding/certificates", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to upload certificates.");
        return;
      }
      setProfile(data.profile);
      setCertFiles([]);
      setSuccess("Certificate file(s) uploaded.");
    } catch {
      setError("Network error uploading certificates.");
    } finally {
      setBusyTask("");
    }
  }

  async function handleSubmitOnboarding() {
    clearFeedback();
    setBusyTask("submit");
    try {
      const res = await fetch("/api/trainer/onboarding/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consentAccepted }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit onboarding.");
        return;
      }
      setProfile(data.profile);
      setSuccess("Onboarding submitted! Our admin team will review your identity documents.");
    } catch {
      setError("Network error submitting onboarding.");
    } finally {
      setBusyTask("");
    }
  }

  async function uploadPolice(e) {
    e.preventDefault();
    clearFeedback();
    if (!policeFile) {
      setError("Please attach your Police Clearance Certificate.");
      return;
    }
    if (policeFile.size > MAX_PRIVATE_FILE_BYTES) {
      setError("Police clearance file exceeds 4 MB.");
      return;
    }

    setBusyTask("police");
    try {
      const fd = new FormData();
      fd.append("police", policeFile);
      const res = await fetch("/api/trainer/onboarding/police", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to upload police clearance.");
        return;
      }
      setProfile(data.profile);
      setSuccess("Police clearance uploaded for admin review.");
    } catch {
      setError("Network error uploading police clearance.");
    } finally {
      setBusyTask("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Current Onboarding Stage
          </div>
          <div className="mt-1 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-black" />
            <span className="text-lg font-bold text-black">{STAGE_LABELS[stage] || stage}</span>
          </div>
        </div>

        <div className="text-right text-xs text-gray-600 space-y-1">
          <div>
            Directory Eligibility:{" "}
            <span
              className={`font-semibold ${
                profile.eligibility?.eligible ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {profile.eligibility?.eligible ? "Eligible to Go Live" : "Pending Requirements"}
            </span>
          </div>
          {v.selfieExpiresAt && (
            <div>
              Selfie valid until: {new Date(v.selfieExpiresAt).toLocaleDateString("en-IN")}
            </div>
          )}
          {v.policeExpiresAt && (
            <div>
              Police valid until: {new Date(v.policeExpiresAt).toLocaleDateString("en-IN")}
            </div>
          )}
        </div>
      </div>

      {activeStrikes.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-1">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" /> Active Compliance Strike(s)
          </div>
          {activeStrikes.map((s) => (
            <div key={s.strikeId} className="text-xs">
              <span className="font-mono font-semibold">{s.type}</span>: {s.reason}
            </div>
          ))}
        </div>
      )}

      {policeClock.active && (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            policeClock.isOverdue
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            <Clock className="h-4 w-4" />
            {policeClock.isOverdue
              ? "Police clearance 30-day deadline exceeded"
              : `Police clearance due in ${policeClock.daysLeft} day(s)`}
          </div>
          <p className="mt-1 text-xs">
            Deadline: {new Date(policeClock.policeDueAt).toLocaleDateString("en-IN")}. Upload your
            Police Clearance Certificate below to complete verification.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          {success}
        </div>
      )}

      {/* Checklist Card 0: Profile Completeness */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-bold text-black">
            {profileComplete ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            )}
            1. Trainer Profile, Emergency Contact &amp; Payout Details
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Includes bio, languages, service areas, monthly fee, emergency contact, and UPI/bank account.
          </p>
        </div>
        <Link
          href="/trainer/profile"
          className="rounded-xl border border-gray-300 px-3.5 py-2 text-xs font-semibold text-black hover:bg-gray-50"
        >
          {profileComplete ? "Review Profile" : "Complete Profile"}
        </Link>
      </div>

      {/* Checklist Card 1: Aadhaar Offline e-KYC */}
      <form
        onSubmit={uploadAadhaar}
        className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-black">
              {v.aadhaarVerified ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-gray-500" />
              )}
              2. Aadhaar Paperless Offline e-KYC
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Upload your UIDAI offline ZIP and enter the 4-character share code. Never upload plain Aadhaar scans.
            </p>
          </div>
          {v.aadhaarVerified && (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Verified ({profile.aadhaarMasked})
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Name on Aadhaar</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-black"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Date of Birth {profile.hasDob ? "(saved)" : "*"}
            </label>
            <input
              type="date"
              required={!profile.hasDob}
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-black"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">4-char Share Code *</label>
            <input
              type="password"
              required
              maxLength={16}
              value={shareCode}
              onChange={(e) => setShareCode(e.target.value)}
              placeholder="e.g., 1234"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-black"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            onChange={(e) => setAadhaarFile(e.target.files?.[0] || null)}
            className="text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-black"
          />
          <button
            type="submit"
            disabled={busyTask === "aadhaar"}
            className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
          >
            {busyTask === "aadhaar" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {v.aadhaarVerified ? "Re-verify Aadhaar ZIP" : "Verify Aadhaar ZIP"}
          </button>
        </div>
      </form>

      {/* Checklist Card 2: Live Selfie */}
      <form
        onSubmit={uploadSelfie}
        className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-black">
              {v.selfieApprovedAt ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <Upload className="h-4 w-4 text-gray-500" />
              )}
              3. Live Selfie (6-month renewal)
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Clear front-facing photo used to verify against your Aadhaar photograph.
            </p>
          </div>
          {v.selfieStatus && (
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold capitalize text-gray-700">
              Status: {v.selfieStatus}
            </span>
          )}
        </div>
        {v.selfieRejectedReason && (
          <p className="text-xs text-red-600">Rejected: {v.selfieRejectedReason}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setSelfieFile(e.target.files?.[0] || null)}
            className="text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-black"
          />
          <button
            type="submit"
            disabled={busyTask === "selfie"}
            className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
          >
            {busyTask === "selfie" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Upload Selfie
          </button>
        </div>
      </form>

      {/* Checklist Card 3: Certificates */}
      <form
        onSubmit={uploadCertificates}
        className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-black">
              <FileText className="h-4 w-4 text-gray-500" />
              4. Training Certificates ({(v.certificateFileIds || []).length}/5 uploaded)
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              PDF, JPG, PNG, or WebP copies of your fitness certifications.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="file"
            multiple
            accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => setCertFiles(Array.from(e.target.files || []))}
            className="text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-black"
          />
          <button
            type="submit"
            disabled={busyTask === "certs"}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-gray-50 disabled:opacity-60"
          >
            {busyTask === "certs" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Add Certificates
          </button>
        </div>
      </form>

      {/* Checklist Card 4: Consent & Submit for Identity Review */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
        <label className="flex items-start gap-2.5 text-xs text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
          />
          <span>{CONSENT_TEXT}</span>
        </label>
        <button
          type="button"
          onClick={handleSubmitOnboarding}
          disabled={busyTask === "submit"}
          className="inline-flex items-center gap-2 rounded-xl bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
        >
          {busyTask === "submit" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Submit Identity Onboarding for Review
        </button>
      </div>

      {/* Checklist Card 5: Police Clearance */}
      <form
        onSubmit={uploadPolice}
        className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-black">
              {v.policeApprovedAt ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-gray-500" />
              )}
              5. Police Clearance Certificate (30-day window, 6-month renewal)
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Required before your profile can be listed in the public directory or assigned clients.
            </p>
          </div>
          {v.policeStatus && (
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold capitalize text-gray-700">
              Status: {v.policeStatus}
            </span>
          )}
        </div>
        {v.policeRejectedReason && (
          <p className="text-xs text-red-600">Rejected: {v.policeRejectedReason}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="file"
            accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => setPoliceFile(e.target.files?.[0] || null)}
            className="text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-black"
          />
          <button
            type="submit"
            disabled={busyTask === "police"}
            className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
          >
            {busyTask === "police" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Upload Police Clearance
          </button>
        </div>
      </form>
    </div>
  );
}
