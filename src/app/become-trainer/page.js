"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { 
  Award, 
  CheckCircle2, 
  FileText, 
  Loader2, 
  Upload,
  User,
  Mail,
  MapPin,
  Briefcase,
  GraduationCap,
  History,
  ShieldCheck,
  ChevronRight
} from "lucide-react";
import { COUNTRIES, getCountry, phoneError } from "@/lib/phone";
import { MAX_PRIVATE_FILE_BYTES } from "@/lib/fileValidation";
import { BRAND } from "@/lib/brand";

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

const inputBase = (hasError) =>
  `w-full rounded-lg border bg-white text-ink placeholder:text-ink-muted outline-none transition focus:ring-2 ${
    hasError
      ? "border-red-400 focus:border-red-500 focus:ring-red-400/20"
      : "border-border focus:border-wellness focus:ring-wellness/10"
  }`;

const inputClass = (hasError = false) =>
  `${inputBase(hasError)} px-4 py-2.5 text-base lg:py-3 lg:text-sm`;

const iconInputClass = (hasError = false) => `${inputClass(hasError)} pl-11`;

const labelClass = "mb-1.5 block text-sm font-medium text-ink lg:mb-2";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

function FieldError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-xs leading-5 text-red-600">
      {message}
    </p>
  );
}

function SectionHeading({ title, description }) {
  return (
    <div className="mb-4 lg:mb-5">
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && (
        <p className="mt-1 text-[13px] leading-5 text-ink-muted lg:text-sm lg:leading-6">
          {description}
        </p>
      )}
    </div>
  );
}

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
  const [fieldErrors, setFieldErrors] = useState({});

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
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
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
    setFieldErrors({});

    const errors = {};
    if (!form.name.trim()) errors.name = "Full name is required.";
    if (!form.email.trim()) errors.email = "Email address is required.";
    const phoneErr = phoneError(form.phone, form.phoneCountry);
    if (phoneErr) errors.phone = phoneErr;
    if (!form.city.trim()) errors.city = "City is required.";
    if (!form.experience) errors.experience = "Years of experience is required.";
    if (!form.bio.trim()) errors.bio = "Coaching bio is required.";
    if (!form.consent) errors.consent = "Consent is required.";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError("Please fill in the highlighted fields to continue.");
      return;
    }

    if (!resumeFile) {
      setError("Please attach your resume as a PDF (max 4 MB).");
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
    <main className="min-h-screen bg-[#070d17] px-4 py-10 text-ink sm:px-6 md:py-16">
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

      <div className="mx-auto max-w-6xl">
        <div className="mt-4 overflow-visible rounded-xl border border-border bg-white shadow-xl shadow-ink/5 lg:mt-8 lg:rounded-2xl">
          <div className="grid items-start lg:grid-cols-[0.8fr_1.2fr]">
            {/* Info panel */}
            <aside className="hidden border-border bg-surface-muted p-9 lg:sticky lg:top-6 lg:block lg:self-start lg:rounded-l-2xl lg:border-r">
              <div className="flex items-center gap-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-wellness text-white">
                  <Award size={22} />
                </div>
                <p className="text-sm font-medium text-ink-muted">
                  Trainer Recruitment
                </p>
              </div>
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-ink">
                Apply to coach with {BRAND.name}
              </h2>
              <p className="mt-4 text-sm leading-7 text-ink-muted">
                No login required to apply. Our recruitment pipeline is designed to find the best fitness experts for our community.
              </p>

              <div className="my-7 border-t border-border" />
              <div className="space-y-5">
                <div className="flex gap-3">
                  <History size={19} className="mt-0.5 shrink-0 text-wellness" />
                  <div>
                    <p className="text-sm font-medium text-ink">
                      1. Apply & verify email
                    </p>
                    <p className="mt-1 text-sm leading-6 text-ink-muted">
                      Submit your application and verify your email to enter our pipeline.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Briefcase size={19} className="mt-0.5 shrink-0 text-wellness" />
                  <div>
                    <p className="text-sm font-medium text-ink">
                      2. Shortlist & interview
                    </p>
                    <p className="mt-1 text-sm leading-6 text-ink-muted">
                      Our team reviews your profile and schedules an interview if you&apos;re a fit.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <ShieldCheck size={19} className="mt-0.5 shrink-0 text-wellness" />
                  <div>
                    <p className="text-sm font-medium text-ink">
                      3. Invite & KYC setup
                    </p>
                    <p className="mt-1 text-sm leading-6 text-ink-muted">
                      Identity & background checks to ensure safety and trust.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-wellness" />
                  <div>
                    <p className="text-sm font-medium text-ink">
                      4. Verified & go live
                    </p>
                    <p className="mt-1 text-sm leading-6 text-ink-muted">
                      Activate your profile and start taking clients in your area.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 rounded-lg border border-border bg-white p-4 text-sm leading-6 text-ink-muted">
                <span className="font-medium text-ink">
                  Join our elite team.
                </span>{" "}
                We look for certified professionals with a passion for helping others achieve their fitness goals.
              </div>
            </aside>

            {/* Form */}
            <div className="min-w-0 p-4 sm:p-6 lg:p-9">
              <div className="mb-5 lg:mb-8">
                <h2 className="text-xl font-semibold tracking-tight text-ink lg:text-2xl">
                  Trainer Application
                </h2>
                <p className="mt-1 text-[13px] leading-5 text-ink-muted lg:mt-2 lg:text-sm lg:leading-6">
                  Fill in the form below to start your journey with us.
                </p>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Honeypot */}
                <div className="hidden" aria-hidden="true">
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={(e) => update("website", e.target.value)}
                  />
                </div>

                <div className="space-y-6 lg:space-y-8">
                  <section>
                    <SectionHeading
                      title="Personal details"
                      description="Basic contact information for your application."
                    />
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:gap-5">
                      <div>
                        <label htmlFor="field-name" className={labelClass}>
                          Full name *
                        </label>
                        <div className="relative">
                          <User
                            size={17}
                            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
                          />
                          <input
                            id="field-name"
                            className={iconInputClass(Boolean(fieldErrors.name))}
                            aria-invalid={Boolean(fieldErrors.name)}
                            placeholder="e.g., Arjun Mehta"
                            autoComplete="name"
                            value={form.name}
                            onChange={(e) => update("name", e.target.value)}
                          />
                        </div>
                        <FieldError message={fieldErrors.name} />
                      </div>

                      <div>
                        <label htmlFor="field-email" className={labelClass}>
                          Email address *
                        </label>
                        <div className="relative">
                          <Mail
                            size={17}
                            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
                          />
                          <input
                            id="field-email"
                            className={iconInputClass(Boolean(fieldErrors.email))}
                            aria-invalid={Boolean(fieldErrors.email)}
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="email"
                            value={form.email}
                            onChange={(e) => update("email", e.target.value)}
                          />
                        </div>
                        <FieldError message={fieldErrors.email} />
                      </div>

                      <div>
                        <label htmlFor="field-phone" className={labelClass}>
                          Mobile number *
                        </label>
                        <div className="flex gap-2">
                          <select
                            value={form.phoneCountry}
                            onChange={(e) => update("phoneCountry", e.target.value)}
                            className="w-28 rounded-lg border border-border bg-white px-2 py-2.5 text-sm text-black focus:border-wellness focus:outline-none focus:ring-2 focus:ring-wellness/10"
                          >
                            {COUNTRIES.map((c) => (
                              <option key={c.iso} value={c.iso}>
                                {c.iso} +{c.dial}
                              </option>
                            ))}
                          </select>
                          <input
                            id="field-phone"
                            type="tel"
                            placeholder={country.example}
                            className={inputClass(Boolean(fieldErrors.phone))}
                            aria-invalid={Boolean(fieldErrors.phone)}
                            value={form.phone}
                            onChange={(e) => update("phone", e.target.value)}
                          />
                        </div>
                        <FieldError message={fieldErrors.phone} />
                      </div>

                      <div>
                        <label htmlFor="field-gender" className={labelClass}>
                          Gender *
                        </label>
                        <select
                          id="field-gender"
                          className={inputClass()}
                          value={form.gender}
                          onChange={(e) => update("gender", e.target.value)}
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Non-binary">Non-binary</option>
                          <option value="Prefer not to say">Prefer not to say</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="field-city" className={labelClass}>
                          City *
                        </label>
                        <div className="relative">
                          <MapPin
                            size={17}
                            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
                          />
                          <input
                            id="field-city"
                            className={iconInputClass(Boolean(fieldErrors.city))}
                            aria-invalid={Boolean(fieldErrors.city)}
                            placeholder="e.g., Bengaluru"
                            value={form.city}
                            onChange={(e) => update("city", e.target.value)}
                          />
                        </div>
                        <FieldError message={fieldErrors.city} />
                      </div>
                    </div>
                  </section>

                  <section className="border-t border-border pt-5 lg:pt-7">
                    <SectionHeading
                      title="Experience & Specialization"
                      description="Tell us about your professional background."
                    />
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:gap-5">
                      <div>
                        <label htmlFor="field-specialization" className={labelClass}>
                          Primary Specialization *
                        </label>
                        <select
                          id="field-specialization"
                          className={inputClass()}
                          value={form.specialization}
                          onChange={(e) => update("specialization", e.target.value)}
                        >
                          {SPECIALIZATIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="field-experience" className={labelClass}>
                          Years of Coaching Experience *
                        </label>
                        <input
                          id="field-experience"
                          type="number"
                          min={0}
                          max={60}
                          className={inputClass(Boolean(fieldErrors.experience))}
                          aria-invalid={Boolean(fieldErrors.experience)}
                          placeholder="e.g., 4"
                          value={form.experience}
                          onChange={(e) => update("experience", e.target.value)}
                        />
                        <FieldError message={fieldErrors.experience} />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="field-certification" className={labelClass}>
                          Certifications Held (Optional text)
                        </label>
                        <div className="relative">
                          <GraduationCap
                            size={17}
                            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
                          />
                          <input
                            id="field-certification"
                            className={iconInputClass()}
                            placeholder="e.g., ACE CPT, K11, RYT-200"
                            value={form.certification}
                            onChange={(e) => update("certification", e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="field-bio" className={labelClass}>
                          Coaching Bio & Background *
                        </label>
                        <textarea
                          id="field-bio"
                          required
                          rows={4}
                          minLength={10}
                          className={`${inputClass(Boolean(fieldErrors.bio))} resize-y`}
                          placeholder="Tell us about the clients you coach, training methodology, and key results..."
                          value={form.bio}
                          onChange={(e) => update("bio", e.target.value)}
                        />
                        <FieldError message={fieldErrors.bio} />
                      </div>
                    </div>
                  </section>

                  <section className="border-t border-border pt-5 lg:pt-7">
                    <SectionHeading
                      title="Documents & Verification"
                      description="Upload your credentials for review."
                    />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-dashed border-border bg-surface-muted p-5">
                        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                          <FileText className="h-4 w-4 text-wellness" /> Resume (PDF, max 4 MB) *
                        </label>
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          required
                          onChange={handleResumeChange}
                          className="mt-3 block w-full text-xs text-ink-muted file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white file:cursor-pointer"
                        />
                        {resumeFile && (
                          <p className="mt-3 flex items-center gap-1 text-xs font-medium text-wellness">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {resumeFile.name}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-dashed border-border bg-surface-muted p-5">
                        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                          <Upload className="h-4 w-4 text-wellness" /> Certificates (up to 5 files)
                        </label>
                        <input
                          type="file"
                          multiple
                          accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
                          onChange={handleCertsChange}
                          className="mt-3 block w-full text-xs text-ink-muted file:mr-3 file:rounded-full file:border-0 file:bg-ink-muted file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white file:cursor-pointer"
                        />
                        {certFiles.length > 0 && (
                          <p className="mt-3 text-xs text-wellness font-medium">
                            {certFiles.length} file{certFiles.length > 1 ? "s" : ""} selected
                          </p>
                        )}
                      </div>
                    </div>
                  </section>

                  {TURNSTILE_SITE_KEY && (
                    <section className="pt-2">
                      <div ref={turnstileRef} />
                    </section>
                  )}

                  <section className="space-y-4 border-t border-border pt-5 lg:pt-7">
                    <div>
                      <label
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${
                          fieldErrors.consent
                            ? "border-red-400"
                            : "border-border"
                        } bg-surface-muted`}
                      >
                        <input
                          id="field-consent"
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-ink"
                          checked={form.consent}
                          onChange={(e) => update("consent", e.target.checked)}
                        />
                        <span className="text-[13px] leading-5 text-ink-muted lg:text-sm lg:leading-6">
                          {CONSENT_TEXT}
                        </span>
                      </label>
                      <FieldError message={fieldErrors.consent} />
                    </div>

                    {error && (
                      <p
                        role="alert"
                        className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
                      >
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-ink/20 transition-all duration-300 hover:bg-black active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 lg:py-4 lg:text-sm"
                    >
                      {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
                      {submitting ? "Uploading & Submitting..." : "Submit Trainer Application"}
                    </button>
                    
                    <p className="text-center text-xs leading-5 text-ink-muted lg:text-left">
                      By submitting, you agree to our terms of service and recruitment policy. Our team will review your application and contact you via email.
                    </p>
                  </section>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
