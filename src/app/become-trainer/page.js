"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { Award, CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import { COUNTRIES, getCountry, phoneError } from "@/lib/phone";
import { MAX_PRIVATE_FILE_BYTES } from "@/lib/fileValidation";

const SPECIALIZATIONS = [
  "Strength Training",
  "Fat Loss & Conditioning",
  "Yoga & Flexibility",
  "Pilates & Core",
  "Calisthenics",
  "Mobility & Rehab",
  "Pre & Post Natal",
  "Senior Fitness",
  "General Fitness",
];

const CONSENT_TEXT =
  "I consent to KP WELLORA collecting and verifying my application details, resume, and certification documents for trainer recruitment and onboarding.";

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

export default function BecomeTrainerPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phoneCountry: "IN",
    phone: "",
    gender: "Prefer not to say",
    city: "",
    specialization: SPECIALIZATIONS[0],
    experience: "",
    certification: "",
    bio: "",
    consent: false,
    website: "", // honeypot
  });

  const [resumeFile, setResumeFile] = useState(null);
  const [certFiles, setCertFiles] = useState([]);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileRef.current) return;
    if (typeof window !== "undefined" && window.turnstile && turnstileRef.current.childElementCount === 0) {
      window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (t) => setTurnstileToken(t),
        "expired-callback": () => setTurnstileToken(""),
      });
    }
  }, []);

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleResumeChange(e) {
    const file = e.target.files?.[0] || null;
    if (file && file.size > MAX_PRIVATE_FILE_BYTES) {
      setError("Resume file exceeds 4 MB. Please compress it and try again.");
      return;
    }
    setError("");
    setResumeFile(file);
  }

  function handleCertsChange(e) {
    const picked = Array.from(e.target.files || []);
    if (picked.length > 5) {
      setError("You can attach at most 5 certification files.");
      return;
    }
    const oversized = picked.find((f) => f.size > MAX_PRIVATE_FILE_BYTES);
    if (oversized) {
      setError(`Certification file "${oversized.name}" exceeds 4 MB.`);
      return;
    }
    setError("");
    setCertFiles(picked);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");

    const phoneErr = phoneError(form.phone, form.phoneCountry);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    if (!resumeFile) {
      setError("Please attach your resume as a PDF (max 4 MB).");
      return;
    }
    if (!form.consent) {
      setError("Please accept the consent checkbox before submitting.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Please complete the human verification check.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("name", form.name);
      fd.append("email", form.email);
      fd.append("phoneCountry", form.phoneCountry);
      fd.append("phone", form.phone);
      fd.append("gender", form.gender);
      fd.append("city", form.city);
      fd.append("specialization", form.specialization);
      fd.append("experience", form.experience);
      fd.append("certification", form.certification);
      fd.append("bio", form.bio);
      fd.append("consent", String(form.consent));
      fd.append("website", form.website);
      if (turnstileToken) {
        fd.append("turnstileToken", turnstileToken);
      }
      fd.append("resume", resumeFile);
      for (const file of certFiles) {
        fd.append("certificates", file);
      }

      const res = await fetch("/api/trainer-application", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit your application.");
        return;
      }

      router.push(
        `/become-trainer/success?email=${encodeURIComponent(data.email || form.email)}&id=${encodeURIComponent(data.applicationId || "")}`
      );
    } catch {
      setError("Network error while submitting your application.");
    } finally {
      setSubmitting(false);
    }
  }

  const country = getCountry(form.phoneCountry);

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      {TURNSTILE_SITE_KEY && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js"
          async
          defer
          onLoad={() => {
            if (window.turnstile && turnstileRef.current && turnstileRef.current.childElementCount === 0) {
              window.turnstile.render(turnstileRef.current, {
                sitekey: TURNSTILE_SITE_KEY,
                callback: (t) => setTurnstileToken(t),
              });
            }
          }}
        />
      )}

      <div className="mx-auto max-w-3xl">
        <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
            <Award className="h-3.5 w-3.5" /> KP WELLORA Trainer Recruitment
          </div>
          <h1 className="mt-3 text-2xl font-bold text-black sm:text-3xl">
            Apply to coach with KP WELLORA
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            No login required to apply. Our recruitment pipeline includes application review, an interview,
            identity &amp; background checks, and profile activation before you start taking clients.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-gray-600 sm:grid-cols-4">
            <div className="rounded-lg bg-gray-50 p-2.5 font-medium">1. Apply &amp; verify email</div>
            <div className="rounded-lg bg-gray-50 p-2.5 font-medium">2. Shortlist &amp; interview</div>
            <div className="rounded-lg bg-gray-50 p-2.5 font-medium">3. Invite &amp; KYC setup</div>
            <div className="rounded-lg bg-gray-50 p-2.5 font-medium">4. Verified &amp; go live</div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          {/* Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website">Website</label>
            <input
              id="website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => update("website", e.target.value)}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder="e.g., Arjun Mehta"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Mobile Number *
              </label>
              <div className="flex gap-2">
                <select
                  value={form.phoneCountry}
                  onChange={(e) => update("phoneCountry", e.target.value)}
                  className="w-28 rounded-xl border border-gray-200 bg-white px-2 py-2.5 text-xs text-black focus:border-black focus:outline-none"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.iso} value={c.iso}>
                      {c.iso} +{c.dial}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => update("phone", e.target.value)}
                  placeholder={country.example}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Gender *
              </label>
              <select
                value={form.gender}
                onChange={(e) => update("gender", e.target.value)}
                className={inputClass}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                City *
              </label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => update("city", e.target.value)}
                placeholder="e.g., Bengaluru"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Primary Specialization *
              </label>
              <select
                value={form.specialization}
                onChange={(e) => update("specialization", e.target.value)}
                className={inputClass}
              >
                {SPECIALIZATIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Years of Coaching Experience *
              </label>
              <input
                type="number"
                required
                min={0}
                max={60}
                value={form.experience}
                onChange={(e) => update("experience", e.target.value)}
                placeholder="e.g., 4"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Certifications Held (Optional text)
              </label>
              <input
                type="text"
                value={form.certification}
                onChange={(e) => update("certification", e.target.value)}
                placeholder="e.g., ACE CPT, K11, RYT-200"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
              Coaching Bio &amp; Background *
            </label>
            <textarea
              required
              rows={4}
              minLength={10}
              value={form.bio}
              onChange={(e) => update("bio", e.target.value)}
              placeholder="Tell us about the clients you coach, training methodology, and key results..."
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4">
              <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
                <FileText className="h-4 w-4" /> Resume (PDF, max 4 MB) *
              </label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                required
                onChange={handleResumeChange}
                className="mt-2 block w-full text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
              {resumeFile && (
                <p className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {resumeFile.name}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4">
              <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
                <Upload className="h-4 w-4" /> Certificates (up to 5 files, 4 MB each)
              </label>
              <input
                type="file"
                multiple
                accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
                onChange={handleCertsChange}
                className="mt-2 block w-full text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
              {certFiles.length > 0 && (
                <p className="mt-2 text-xs text-emerald-700">
                  {certFiles.length} file{certFiles.length > 1 ? "s" : ""} selected
                </p>
              )}
            </div>
          </div>

          {TURNSTILE_SITE_KEY && <div ref={turnstileRef} className="pt-1" />}

          <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-xs text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(e) => update("consent", e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
            />
            <span>{CONSENT_TEXT}</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "Uploading & Submitting..." : "Submit Trainer Application"}
          </button>
        </form>
      </div>
    </div>
  );
}
