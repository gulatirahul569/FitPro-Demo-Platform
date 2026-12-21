"use client";

import { useState } from "react";
import { Loader2, Upload, ShieldCheck } from "lucide-react";
import { FITNESS_GOALS } from "@/lib/leadOptions";
import { FEATURES } from "@/lib/features";

export const CONSENT_TEXT = FEATURES.customerAadhaarKyc
  ? "I consent to KP WELLORA collecting my personal details, fitness goal, health/injury notes, emergency contact, and Aadhaar offline e-KYC data (name, DOB, gender, address, photo, and last 4 digits) solely to verify identity, deliver safe personal training, and maintain package records. Sensitive documents are stored privately and kept only as long as needed for service and legal compliance."
  : "I consent to KP WELLORA collecting my personal details, date of birth, fitness goal, health/injury notes and emergency contact solely to deliver safe personal training and maintain package records. My data is stored privately and kept only as long as needed for service and legal compliance.";

const inputClass =
  "w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none";

export default function CustomerOnboardingForm({
  endpoint,
  extraFields = {},
  prefill = {},
  onSuccess,
  submitLabel = "Submit Onboarding",
}) {
  const hasPresetGoal = FITNESS_GOALS.includes(prefill.goal) && prefill.goal !== "Other";
  const initialGoal = hasPresetGoal
    ? prefill.goal
    : prefill.goal
    ? "Other"
    : FITNESS_GOALS[0];
  const initialCustomGoal =
    !hasPresetGoal && prefill.goal && prefill.goal !== "Other" ? prefill.goal : "";

  const [form, setForm] = useState({
    fullName: prefill.fullName || "",
    phone: prefill.phone || "",
    email: prefill.email || "",
    address: prefill.address || "",
    pinCode: prefill.pinCode || "",
    dob: "",
    gender: "",
    goal: initialGoal,
    customGoal: initialCustomGoal,
    healthNotes: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    shareCode: "",
    consent: false,
  });
  const [aadhaarFile, setAadhaarFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");

    if (FEATURES.customerAadhaarKyc && !aadhaarFile) {
      setError("Please attach your Aadhaar Paperless Offline e-KYC ZIP file.");
      return;
    }
    if (!form.consent) {
      setError("Please accept the consent checkbox to proceed.");
      return;
    }

    const finalGoal = form.goal === "Other" ? form.customGoal.trim() : form.goal;
    if (form.goal === "Other" && finalGoal.length < 2) {
      setError("Please describe your fitness goal.");
      return;
    }

    setBusy(true);
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(extraFields)) {
        if (v !== undefined && v !== null) fd.append(k, String(v));
      }
      fd.append("fullName", form.fullName);
      fd.append("phone", form.phone);
      fd.append("email", form.email);
      fd.append("address", form.address);
      fd.append("pinCode", form.pinCode);
      fd.append("dob", form.dob);
      fd.append("gender", form.gender);
      fd.append("goal", finalGoal);
      fd.append("healthNotes", form.healthNotes);
      fd.append("emergencyContactName", form.emergencyContactName);
      fd.append("emergencyContactPhone", form.emergencyContactPhone);
      fd.append("consent", String(form.consent));
      if (FEATURES.customerAadhaarKyc) {
        fd.append("shareCode", form.shareCode);
        fd.append("aadhaarFile", aadhaarFile);
      }

      const res = await fetch(endpoint, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Could not submit onboarding.");
        return;
      }

      onSuccess?.(data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Full name {FEATURES.customerAadhaarKyc && "(as on Aadhaar)"} *
          </label>
          <input
            type="text"
            required
            value={form.fullName}
            onChange={(e) => update("fullName", e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Phone number *
          </label>
          <input
            type="tel"
            required
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Email address *
          </label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Date of birth *
          </label>
          <input
            type="date"
            required
            value={form.dob}
            onChange={(e) => update("dob", e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Gender *
          </label>
          <select
            required
            value={form.gender}
            onChange={(e) => update("gender", e.target.value)}
            className={inputClass}
          >
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Fitness goal *
          </label>
          <select
            required
            value={form.goal}
            onChange={(e) => update("goal", e.target.value)}
            className={inputClass}
          >
            {FITNESS_GOALS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          {form.goal === "Other" && (
            <input
              type="text"
              required
              maxLength={60}
              value={form.customGoal}
              onChange={(e) => update("customGoal", e.target.value)}
              placeholder="Describe your fitness goal..."
              className={`${inputClass} mt-2`}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Home address *
          </label>
          <input
            type="text"
            required
            value={form.address}
            onChange={(e) => update("address", e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            PIN code *
          </label>
          <input
            type="text"
            required
            pattern="\d{6}"
            maxLength={6}
            placeholder="6 digits"
            value={form.pinCode}
            onChange={(e) => update("pinCode", e.target.value.replace(/\D/g, ""))}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-700">
          Injuries, medical conditions, or health notes
        </label>
        <textarea
          rows={3}
          value={form.healthNotes}
          onChange={(e) => update("healthNotes", e.target.value)}
          placeholder="Mention any knee/back pain, surgery history, or write None."
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Emergency contact name *
          </label>
          <input
            type="text"
            required
            value={form.emergencyContactName}
            onChange={(e) => update("emergencyContactName", e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">
            Emergency contact phone *
          </label>
          <input
            type="tel"
            required
            value={form.emergencyContactPhone}
            onChange={(e) => update("emergencyContactPhone", e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {FEATURES.customerAadhaarKyc && (
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-black">
          <ShieldCheck size={16} />
          Aadhaar Paperless Offline e-KYC
        </div>
        <p className="mb-3 text-xs leading-5 text-gray-600">
          Download your offline e-KYC ZIP from myAadhaar (less than 90 days old) and enter the 4-character share code you set. We never store your 12-digit Aadhaar number.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Aadhaar Offline ZIP (.zip, max 4 MB) *
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 bg-white px-3 py-2.5 text-xs font-medium text-gray-700 hover:border-black">
              <Upload size={14} />
              <span className="truncate">
                {aadhaarFile ? aadhaarFile.name : "Choose .zip file"}
              </span>
              <input
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                className="hidden"
                onChange={(e) => setAadhaarFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Share code *
            </label>
            <input
              type="password"
              required
              maxLength={16}
              placeholder="4-character code"
              value={form.shareCode}
              onChange={(e) => update("shareCode", e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>
      )}

      <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 p-3.5 text-xs leading-5 text-gray-700">
        <input
          type="checkbox"
          checked={form.consent}
          onChange={(e) => update("consent", e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 rounded border-gray-300"
        />
        <span>{CONSENT_TEXT}</span>
      </label>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-60"
      >
        {busy && <Loader2 size={16} className="animate-spin" />}
        {busy ? "Verifying and saving..." : submitLabel}
      </button>
    </form>
  );
}
