"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import {
  CalendarDays,
  Clock3,
  Dumbbell,
  Mail,
  MapPin,
  User,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { FITNESS_GOALS } from "@/lib/leadOptions";
import { formatPrice } from "@/lib/packages";
import { minBookableDateIST, validateSlots } from "@/lib/validateSlots";
import PhoneInput from "@/components/PhoneInput";
import {
  DEFAULT_COUNTRY,
  getCountry,
  normalizePhone,
  phoneError,
  toE164,
} from "@/lib/phone";

// Light theme to match the rest of the site (page bg surface-muted, white cards, ink accents).
// Mobile-first sizing (below lg); lg: values match the original desktop design.
// text-base on mobile also stops iOS from zooming when an input is focused.
const inputBase = (hasError) =>
  `w-full rounded-lg border bg-white text-ink placeholder:text-ink-muted outline-none transition focus:ring-2 ${
    hasError
      ? "border-red-400 focus:border-red-500 focus:ring-red-400/20"
      : "border-border focus:border-wellness focus:ring-wellness/10"
  }`;

const inputClass = (hasError = false) =>
  `${inputBase(hasError)} px-4 py-2.5 text-base lg:py-3 lg:text-sm`;
const slotInputClass = `${inputBase(false)} min-w-0 px-3 py-2.5 text-base sm:px-4 lg:py-3 lg:text-sm`;
const iconInputClass = (hasError = false) => `${inputClass(hasError)} pl-11`;
const labelClass = "mb-1.5 block text-sm font-medium text-ink lg:mb-2";
const SLOT_LABELS = ["First choice *", "Second choice", "Third choice"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) =>
  String(i * 5).padStart(2, "0"),
);

// 12-hour time picker (hour : minute AM/PM).
// value / onChange use 24-hour "HH:mm" (e.g. "16:00"), shown as 04 : 00 PM,
// so validateSlots and the API keep working unchanged.
function TimeInput({ value, onChange }) {
  let hour = "";
  let minute = "00";
  let period = "AM";

  if (value) {
    const [h, m] = value.split(":").map(Number);
    period = h >= 12 ? "PM" : "AM";
    hour = String(h % 12 === 0 ? 12 : h % 12);
    minute = String(m).padStart(2, "0");
  }

  const emit = (h12, m, p) => {
    if (!h12) return onChange("");
    const h24 = (Number(h12) % 12) + (p === "PM" ? 12 : 0);
    onChange(`${String(h24).padStart(2, "0")}:${m}`);
  };

  // appearance-none removes the native arrow, which was eating the width and clipping "04" / "00" / "AM".
  const selectClass = `${inputBase(false)} min-w-0 flex-1 cursor-pointer appearance-none px-1 py-2.5 text-center text-base lg:py-3 lg:text-sm disabled:cursor-not-allowed disabled:opacity-50`;

  return (
    <div className="flex items-center gap-1.5">
      <select
        aria-label="Hour"
        className={selectClass}
        value={hour}
        onChange={(e) => emit(e.target.value, minute, period)}
      >
        <option value="">--</option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {String(h).padStart(2, "0")}
          </option>
        ))}
      </select>
      <span className="text-slate-500">:</span>
      <select
        aria-label="Minute"
        className={selectClass}
        value={minute}
        disabled={!hour}
        onChange={(e) => emit(hour, e.target.value, period)}
      >
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <select
        aria-label="AM or PM"
        className={selectClass}
        value={period}
        disabled={!hour}
        onChange={(e) => emit(hour, minute, e.target.value)}
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}

// Same rules as /api/demo-requests (both use @/lib/phone),
// so people see problems before submitting.
function validateDetails(form) {
  const errors = {};

  const name = form.name.trim();
  if (!name) errors.name = "Full name is required.";
  else if (name.length < 2) errors.name = "Please enter your full name.";

  const phoneMsg = phoneError(form.phone, form.phoneCountry);
  if (phoneMsg) errors.phone = phoneMsg;

  const email = form.email.trim();
  if (!email) errors.email = "Email address is required.";
  else if (!EMAIL_RE.test(email))
    errors.email = "Enter a valid email address.";

  const address = form.address.trim();
  if (!address) errors.address = "Address / PIN code is required.";
  else if (address.length < 6)
    errors.address = "Please enter your area, city and PIN code.";

  if (!form.packageSlug) errors.packageSlug = "Please choose a package.";

  if (!form.goal) errors.goal = "Please choose a fitness goal.";
  else if (form.goal === "Other" && form.customGoal.trim().length < 2) {
    errors.customGoal = "Please describe your fitness goal.";
  }

  if (!form.consent) errors.consent = "Please accept this to continue.";

  return errors;
}

// Loads Razorpay Checkout once, on demand.
function loadRazorpay() {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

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

export default function DemoRequestForm({
  packages = [],
  initialPackage = "",
  initialDate = "",
  initialTime = "",
  source = "",
  medium = "",
  campaign = "",
}) {
  const router = useRouter();

  const demoPackages = packages.filter((p) => p.type === "demo");
  const mainPackages = packages.filter((p) => p.type === "main");
  const startingPackage = packages.some((p) => p.slug === initialPackage)
    ? initialPackage
    : "";

  const [form, setForm] = useState({
    name: "",
    phone: "",
    phoneCountry: DEFAULT_COUNTRY,
    email: "",
    address: "",
    goal: "",
    customGoal: "",
    packageSlug: startingPackage,
    notes: "",
    consent: false,
    website: "",
  });
  const minDate = minBookableDateIST();
  const safeInitDate =
    /^\d{4}-\d{2}-\d{2}$/.test(initialDate) && initialDate >= minDate
      ? initialDate
      : "";
  const safeInitTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(initialTime)
    ? initialTime
    : "";

  const [slots, setSlots] = useState([
    { date: safeInitTime && !safeInitDate ? minDate : safeInitDate, time: safeInitTime },
    { date: "", time: "" },
    { date: "", time: "" },
  ]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef(null);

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

  const selectedPackage = packages.find((p) => p.slug === form.packageSlug);

  const setField = (key) => (e) => {
    setForm((current) => ({
      ...current,
      [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));
    // Clear that field's error as soon as the person edits it.
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  // Changing country also trims an already-typed number to the new limit.
  const setPhoneCountry = (iso) => {
    setForm((current) => ({
      ...current,
      phoneCountry: iso,
      phone: current.phone.slice(0, getCountry(iso).max),
    }));
    setFieldErrors((current) => {
      if (!current.phone) return current;
      const next = { ...current };
      delete next.phone;
      return next;
    });
  };

  const setSlot = (index, key) => (e) =>
    setSlots((current) =>
      current.map((slot, i) =>
        i === index ? { ...slot, [key]: e.target.value } : slot,
      ),
    );

  // Time picker passes the 24-hour "HH:mm" value directly (no event).
  const setSlotTime = (index) => (value) =>
    setSlots((current) =>
      current.map((slot, i) => (i === index ? { ...slot, time: value } : slot)),
    );

  async function handleSubmit() {
    setError("");

    const errors = validateDetails(form);
    const slotError = validateSlots(slots);

    setFieldErrors(errors);

    const firstField = Object.keys(errors)[0];

    if (firstField || slotError) {
      setError(
        slotError || "Please fill in the highlighted fields to continue.",
      );

      if (firstField) {
        const el = document.getElementById(`field-${firstField}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus({ preventScroll: true });
      }
      return;
    }

    setSubmitting(true);

    try {
      // 1. Save the request (as unpaid) and get a Razorpay order back.
      const res = await fetch("/api/demo-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          phone: normalizePhone(form.phone, form.phoneCountry), // national digits
          phoneCountry: form.phoneCountry,
          slots,
          source,
          medium,
          campaign,
          turnstileToken,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.orderId) {
        setError(data.error || "Could not start payment. Please try again.");
        setSubmitting(false);
        return;
      }

      // 2. Load Razorpay Checkout.
      const loaded = await loadRazorpay();
      if (!loaded) {
        setError(
          "Could not load the payment window. Please check your connection and try again.",
        );
        setSubmitting(false);
        return;
      }

      // 3. Open the payment window.
      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        order_id: data.orderId,
        name: BRAND.name,
        description: selectedPackage?.name || "In-home fitness demo",
        prefill: {
          name: form.name.trim(),
          email: form.email.trim(),
          contact: toE164(form.phone, form.phoneCountry),
        },
        theme: { color: "#0f172a" },
        handler: async (response) => {
          // Payment is already done here. Verification confirms it on our side;
          // the webhook covers us if this call fails.
          try {
            await fetch("/api/demo-requests/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
          } catch {}
          router.push(
            `/demo-request-success?id=${encodeURIComponent(data.leadId)}`,
          );
        },
        modal: { ondismiss: () => setSubmitting(false) },
      });

      rzp.on("payment.failed", () => {
        setError("Payment failed. Please try again.");
        setSubmitting(false);
      });

      rzp.open();
    } catch {
      setError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-4 overflow-visible rounded-xl border border-border bg-white shadow-xl shadow-ink/5 lg:mt-8 lg:rounded-2xl">
      {TURNSTILE_SITE_KEY && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={() => {
            if (window.turnstile && turnstileRef.current && turnstileRef.current.childElementCount === 0) {
              window.turnstile.render(turnstileRef.current, {
                sitekey: TURNSTILE_SITE_KEY,
                callback: (t) => setTurnstileToken(t),
                "expired-callback": () => setTurnstileToken(""),
              });
            }
          }}
        />
      )}
      <div className="grid items-start lg:grid-cols-[0.8fr_1.2fr]">
        {/* Mobile info panel: visible on mobile, hidden on desktop */}
        <aside className="lg:hidden border-border bg-surface-muted p-6 mb-6 rounded-2xl">
          <div className="flex items-center gap-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-wellness text-white">
              <Dumbbell size={22} />
            </div>
            <p className="text-sm font-medium text-ink-muted">
              In-home fitness demo
            </p>
          </div>
          <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-ink">
            Let&apos;s find a time that works for you.
          </h2>
          <p className="mt-4 text-sm leading-7 text-ink-muted">
            Share a few details about yourself and your fitness goals. Our team
            will get in touch to discuss trainer availability and arrange your
            demo.
          </p>

          <div className="my-5 border-t border-border" />
          <div className="space-y-4">
            <div className="flex gap-3">
              <Dumbbell size={19} className="mt-0.5 shrink-0 text-wellness" />
              <div>
                <p className="text-sm font-medium text-ink">
                  Built around your goals
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  Tell us what you&apos;re working towards so we can understand what
                  kind of support you need.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <CalendarDays size={19} className="mt-0.5 shrink-0 text-wellness" />
              <div>
                <p className="text-sm font-medium text-ink">
                  Your preferred schedule
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  Add up to three date and time options that suit you. Our team
                  will confirm availability with you.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <MapPin size={19} className="mt-0.5 shrink-0 text-wellness" />
              <div>
                <p className="text-sm font-medium text-ink">
                  Trainer availability near you
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  We&apos;ll use your area to check whether a trainer is available
                  nearby.
                </p>
              </div>
            </div>
          </div>
          <p className="mt-5 rounded-lg border border-border bg-white p-4 text-sm leading-6 text-ink-muted">
            <span className="font-medium text-ink">
              Secure online payment.
            </span>{" "}
            Your package amount is paid when you submit, which confirms your
            request. If we can&apos;t arrange a demo for you, you&apos;ll be refunded.
          </p>
          <p className="mt-3 text-sm leading-6 text-ink-muted">
            We&apos;ll contact you to discuss availability, answer any questions, and
            confirm the arrangements before your demo.
          </p>
        </aside>

        {/* Desktop info panel: hidden on mobile/tablet, visible and sticky on desktop (lg and up). */}
        <aside className="hidden border-border bg-surface-muted p-9 lg:sticky lg:top-6 lg:block lg:self-start lg:rounded-l-2xl lg:border-r">
          <div className="flex items-center gap-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-wellness text-white">
              <Dumbbell size={22} />
            </div>
            <p className="text-sm font-medium text-ink-muted">
              In-home fitness demo
            </p>
          </div>
          <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-ink">
            Let’s find a time that works for you.
          </h2>
          <p className="mt-4 text-sm leading-7 text-ink-muted">
            Share a few details about yourself and your fitness goals. Our team
            will get in touch to discuss trainer availability and arrange your
            demo.
          </p>

          <div className="my-7 border-t border-border" />
          <div className="space-y-5">
            <div className="flex gap-3">
              <Dumbbell size={19} className="mt-0.5 shrink-0 text-wellness" />
              <div>
                <p className="text-sm font-medium text-ink">
                  Built around your goals
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  Tell us what you’re working towards so we can understand what
                  kind of support you need.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <CalendarDays
                size={19}
                className="mt-0.5 shrink-0 text-wellness"
              />
              <div>
                <p className="text-sm font-medium text-ink">
                  Your preferred schedule
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  Add up to three date and time options that suit you. Our team
                  will confirm availability with you.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <MapPin size={19} className="mt-0.5 shrink-0 text-wellness" />
              <div>
                <p className="text-sm font-medium text-ink">
                  Trainer availability near you
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  We’ll use your area to check whether a trainer is available
                  nearby.
                </p>
              </div>
            </div>
          </div>
          <p className="mt-8 rounded-lg border border-border bg-white p-4 text-sm leading-6 text-ink-muted">
            <span className="font-medium text-ink">
              Secure online payment.
            </span>{" "}
            Your package amount is paid when you submit, which confirms your
            request. If we can’t arrange a demo for you, you’ll be refunded.
          </p>
          <p className="mt-4 text-sm leading-6 text-ink-muted">
            We’ll contact you to discuss availability, answer any questions, and
            confirm the arrangements before your demo.
          </p>
        </aside>

        {/* The form remains in normal page flow and scrolls while the left panel sticks on desktop. */}
        <div className="min-w-0 p-4 sm:p-6 lg:p-9">
          <div className="mb-5 lg:mb-8">
            <h2 className="text-xl font-semibold tracking-tight text-ink lg:text-2xl">
              Request a demo
            </h2>
            <p className="mt-1 text-[13px] leading-5 text-ink-muted lg:mt-2 lg:text-sm lg:leading-6">
              Fill in the form, pay securely online, and we’ll contact you to
              take it from there.
            </p>
          </div>

          {/* Honeypot — preserved */}
          <div className="hidden" aria-hidden="true">
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={setField("website")}
            />
          </div>

          <div className="space-y-6 lg:space-y-8">
            <section>
              <SectionHeading
                title="Your details"
                description="Enter your contact information below."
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
                      placeholder="Your name"
                      autoComplete="name"
                      value={form.name}
                      onChange={setField("name")}
                    />
                  </div>
                  <FieldError message={fieldErrors.name} />
                </div>
                <div>
                  <label htmlFor="field-phone" className={labelClass}>
                    Phone number *
                  </label>
                  <PhoneInput
                    id="field-phone"
                    country={form.phoneCountry}
                    value={form.phone}
                    onChange={setField("phone")}
                    onCountryChange={setPhoneCountry}
                    hasError={Boolean(fieldErrors.phone)}
                  />
                  <FieldError message={fieldErrors.phone} />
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
                      onChange={setField("email")}
                    />
                  </div>
                  <FieldError message={fieldErrors.email} />
                </div>
                <div>
                  <label htmlFor="field-address" className={labelClass}>
                    Address / PIN code *
                  </label>
                  <div className="relative">
                    <MapPin
                      size={17}
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
                    />
                    <input
                      id="field-address"
                      className={iconInputClass(Boolean(fieldErrors.address))}
                      aria-invalid={Boolean(fieldErrors.address)}
                      placeholder="Area, city and PIN code"
                      autoComplete="street-address"
                      value={form.address}
                      onChange={setField("address")}
                    />
                  </div>
                  {fieldErrors.address ? (
                    <FieldError message={fieldErrors.address} />
                  ) : (
                    <p className="mt-1.5 text-xs leading-5 text-ink-muted lg:mt-2">
                      This helps us check local trainer availability.
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="field-packageSlug" className={labelClass}>
                    Select a package *
                  </label>
                  <select
                    id="field-packageSlug"
                    className={inputClass(Boolean(fieldErrors.packageSlug))}
                    aria-invalid={Boolean(fieldErrors.packageSlug)}
                    value={form.packageSlug}
                    onChange={setField("packageSlug")}
                  >
                    <option value="">Choose a package</option>
                    {demoPackages.length > 0 && (
                      <optgroup label="Demo Packages">
                        {demoPackages.map((pkg) => (
                          <option key={pkg.slug} value={pkg.slug}>
                            {pkg.name} — {formatPrice(pkg.price)}
                            {pkg.sessions ? ` (${pkg.sessions})` : ""}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {mainPackages.length > 0 && (
                      <optgroup label="Main Packages">
                        {mainPackages.map((pkg) => (
                          <option key={pkg.slug} value={pkg.slug}>
                            {pkg.name} — {formatPrice(pkg.price)}
                            {pkg.sessions ? ` (${pkg.sessions})` : ""}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <FieldError message={fieldErrors.packageSlug} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="field-goal" className={labelClass}>
                    What’s your fitness goal? *
                  </label>
                  <select
                    id="field-goal"
                    className={inputClass(Boolean(fieldErrors.goal))}
                    aria-invalid={Boolean(fieldErrors.goal)}
                    value={form.goal}
                    onChange={setField("goal")}
                  >
                    <option value="">Choose a goal</option>
                    {FITNESS_GOALS.map((goal) => (
                      <option key={goal} value={goal}>
                        {goal}
                      </option>
                    ))}
                  </select>
                  <FieldError message={fieldErrors.goal} />
                  {form.goal === "Other" && (
                    <div className="mt-3">
                      <label htmlFor="field-customGoal" className={labelClass}>
                        Please specify your fitness goal *
                      </label>
                      <input
                        id="field-customGoal"
                        type="text"
                        className={inputClass(Boolean(fieldErrors.customGoal))}
                        aria-invalid={Boolean(fieldErrors.customGoal)}
                        placeholder="Type what you are looking for (e.g., marathon prep, posture)"
                        maxLength={60}
                        value={form.customGoal}
                        onChange={setField("customGoal")}
                      />
                      <FieldError message={fieldErrors.customGoal} />
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="border-t border-slate-200 pt-5 lg:pt-7">
              <SectionHeading
                title="When would you like your demo?"
                description="First choice is required (tomorrow or later). Add up to two more, each on a different day. We’ll confirm the final time with you."
              />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                {slots.map((slot, i) => (
                  <div
                    key={i}
                    className="min-w-0 rounded-xl border border-slate-200 bg-[#f3f4fa] p-3 sm:p-4"
                  >
                    <p className="mb-2.5 text-sm font-medium text-slate-900 sm:mb-4">
                      {SLOT_LABELS[i]}
                    </p>
                    {/* Date and time are stacked so the 3-part time picker has enough width. */}
                    <div className="space-y-3">
                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-2 text-xs text-slate-500 sm:mb-2">
                          <CalendarDays size={14} />
                          Date
                        </label>
                        <input
                          className={slotInputClass}
                          type="date"
                          min={minDate}
                          value={slot.date}
                          onChange={setSlot(i, "date")}
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-2 text-xs text-slate-500 sm:mb-2">
                          <Clock3 size={14} />
                          Time
                        </label>
                        <TimeInput
                          value={slot.time}
                          onChange={setSlotTime(i)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="border-t border-slate-200 pt-5 lg:pt-7">
              <SectionHeading
                title="Anything else we should know?"
                description="Optional — add any requests or details that may help us plan your demo."
              />
              <label htmlFor="field-notes" className={labelClass}>
                Notes
              </label>
              <textarea
                id="field-notes"
                className={`${inputClass()} resize-y`}
                rows={3}
                placeholder="Write a note (optional)"
                value={form.notes}
                onChange={setField("notes")}
              />
            </section>

            <section className="space-y-3.5 border-t border-slate-200 pt-5 lg:space-y-4 lg:pt-7">
              {TURNSTILE_SITE_KEY && (
                <div>
                  <div ref={turnstileRef} />
                </div>
              )}

              <div>
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 lg:p-4 ${
                    fieldErrors.consent
                      ? "border-red-400"
                      : "border-slate-200"
                  }`}
                >
                  <input
                    id="field-consent"
                    type="checkbox"
                    className="mt-1 h-4 w-4 shrink-0 accent-slate-900"
                    checked={form.consent}
                    onChange={setField("consent")}
                  />
                  <span className="text-[13px] leading-5 text-slate-600 lg:text-sm lg:leading-6">
                    I agree that{" "}
                    <span className="font-medium text-slate-900">
                      {BRAND.name}
                    </span>{" "}
                    may contact me by phone or email about this demo request
                    and use my details to arrange it.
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
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="flex w-full items-center justify-center rounded-full bg-slate-900 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-slate-900/20 transition-all duration-300 hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 lg:py-4 lg:text-sm"
              >
                {submitting
                  ? "Processing…"
                  : selectedPackage
                    ? `Pay ${formatPrice(selectedPackage.price)} & request demo`
                    : "Pay & request demo"}
              </button>
              <p className="text-center text-xs leading-5 text-slate-500 lg:text-left">
                Secure payment via Razorpay (UPI, cards, netbanking). Our team
                will contact you to confirm your demo time.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}