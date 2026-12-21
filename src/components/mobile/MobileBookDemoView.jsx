"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, Lock, Mail, MapPin, User } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { FITNESS_GOALS } from "@/lib/leadOptions";
import { formatPrice } from "@/lib/packages";
import { minBookableDateIST, validateSlots } from "@/lib/validateSlots";
import PhoneInput from "@/components/PhoneInput";
import { DEFAULT_COUNTRY, getCountry, normalizePhone, phoneError, toE164 } from "@/lib/phone";
import { GLASS_CARD_STYLE, GLASS_PALETTE as p, getUpcomingDaysIST } from "./theme";
import MobileDashboardBackdrop from "./MobileDashboardBackdrop";
import MobileBottomNav from "./MobileBottomNav";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
const TIMES = [
  ["06:30", "6:30 AM"], ["07:30", "7:30 AM"], ["09:00", "9:00 AM"], ["17:00", "5:00 PM"],
  ["18:00", "6:00 PM"], ["19:00", "7:00 PM"], ["20:00", "8:00 PM"],
];

const INPUT = "w-full min-w-0 rounded-2xl border px-3.5 py-2.5 text-sm outline-none placeholder:text-zinc-500 [color-scheme:dark]";
const box = (bad) => ({ background: "rgba(255,255,255,0.06)", borderColor: bad ? "#F87171" : p.border, color: p.text });
const chip = (on) => ({ background: on ? p.accent : "rgba(255,255,255,0.06)", color: on ? p.accentText : p.text, borderColor: on ? p.accent : p.border });

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

function timeLabel(hhmm) {
  if (!hhmm) return "Time";
  const [h, m] = hhmm.split(":");
  return `${Number(h) % 12 || 12}:${m} ${Number(h) >= 12 ? "PM" : "AM"}`;
}

function Err({ msg }) {
  return msg ? <p role="alert" className="text-xs text-red-400">{msg}</p> : null;
}

// Defined outside the main component so inputs keep focus while typing
function Field({ id, label, icon: Icon, error, onChange, ...props }) {
  return (
    <div id={`mb-sec-${id}`} className="space-y-1">
      <label htmlFor={`mb-${id}`} className="text-xs font-semibold" style={{ color: p.muted }}>{label}</label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: p.muted }} />
        <input id={`mb-${id}`} {...props} onChange={(e) => onChange(e.target.value)} className={`${INPUT} pl-10`} style={box(error)} />
      </div>
      <Err msg={error} />
    </div>
  );
}

export default function MobileBookDemoView({
  packages = [], initialPackage = "", initialDate = "", initialTime = "",
  source = "", medium = "", campaign = "",
}) {
  const router = useRouter();
  const { data: session } = useSession();

  const demoPackages = useMemo(() => packages.filter((k) => k.type === "demo"), [packages]);
  const mainPackages = useMemo(() => packages.filter((k) => k.type === "main"), [packages]);
  const preselected = packages.find((k) => k.slug === initialPackage);
  // A plan chosen earlier (e.g. on Compare Plans) skips straight to step 2
  const firstStep = preselected ? 2 : 1;

  const [step, setStep] = useState(firstStep);
  const [planTab, setPlanTab] = useState(preselected?.type === "main" ? "main" : "demo");
  const [packageSlug, setPackageSlug] = useState(preselected?.slug || "");
  const [goal, setGoal] = useState("");
  const [customGoal, setCustomGoal] = useState("");

  const minDate = minBookableDateIST();
  const days = useMemo(() => getUpcomingDaysIST(7).filter((d) => d.key >= minDate), [minDate]);
  const [slots, setSlots] = useState(() => [
    {
      date: /^\d{4}-\d{2}-\d{2}$/.test(initialDate) && initialDate >= minDate ? initialDate : days[0]?.key || minDate,
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(initialTime) ? initialTime : "19:00",
    },
    { date: "", time: "" },
    { date: "", time: "" },
  ]);
  const [customDate, setCustomDate] = useState(() => !days.some((d) => d.key === slots[0].date));
  const [customTime, setCustomTime] = useState(() => !TIMES.some(([v]) => v === slots[0].time));
  const [backup, setBackup] = useState(false);

  const [nameInput, setNameInput] = useState(null);
  const [emailInput, setEmailInput] = useState(null);
  const [phone, setPhone] = useState("");
  const [phoneCountry, setPhoneCountry] = useState(DEFAULT_COUNTRY);
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");

  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReady, setTurnstileReady] = useState(false);
  const turnstileRef = useRef(null);

  const name = nameInput ?? (session?.user?.name || "");
  const email = emailInput ?? (session?.user?.email || "");
  const selected = packages.find((k) => k.slug === packageSlug);
  const tabbed = planTab === "main" ? mainPackages : demoPackages;
  const plans = tabbed.length ? tabbed : packages;

  useEffect(() => {
    const el = turnstileRef.current;
    if (step !== 3 || !SITE_KEY || !window.turnstile || !el || el.childElementCount) return;
    window.turnstile.render(el, {
      sitekey: SITE_KEY,
      callback: (t) => setTurnstileToken(t),
      "expired-callback": () => setTurnstileToken(""),
    });
  }, [step, turnstileReady]);

  // The phone's back button goes to the previous step
  useEffect(() => {
    const onPop = () => {
      const m = window.location.hash.match(/^#step-([123])$/);
      setStep(m ? Number(m[1]) : firstStep);
      setError("");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [firstStep]);

  const goStep = (n) => {
    window.history.pushState(null, "", `#step-${n}`);
    setStep(n);
    window.scrollTo(0, 0);
  };

  const clearErr = (k) => setFieldErrors((c) => ({ ...c, [k]: undefined }));
  const edit = (setter, key) => (value) => { setter(value); clearErr(key); };
  const updateSlot = (i, key, value) => {
    setSlots((c) => c.map((s, j) => (j === i ? { ...s, [key]: value } : s)));
    setError("");
  };

  const goalErrors = () => {
    if (!goal) return { goal: "Tap a fitness goal above." };
    if (goal === "Other" && customGoal.trim().length < 2) return { customGoal: "Describe your fitness goal." };
    return {};
  };

  function handleContinue() {
    const errors = goalErrors();
    const slotError = validateSlots(slots);
    setFieldErrors(errors);
    if (Object.keys(errors).length || slotError) {
      setError(slotError || errors.goal || errors.customGoal);
      return;
    }
    setError("");
    goStep(3);
  }

  async function handleSubmit() {
    setError("");
    const errors = {};
    if (!packageSlug) errors.packageSlug = "Select a plan.";
    Object.assign(errors, goalErrors());
    if (name.trim().length < 2) errors.name = "Please enter your full name.";
    const phoneMsg = phoneError(phone, phoneCountry);
    if (phoneMsg) errors.phone = phoneMsg;
    if (!EMAIL_RE.test(email.trim())) errors.email = "Enter a valid email address.";
    if (address.trim().length < 6) errors.address = "Enter your area, city & PIN code.";
    if (!consent) errors.consent = "Please accept to proceed.";

    const slotError = validateSlots(slots);
    setFieldErrors(errors);
    const first = Object.keys(errors)[0];
    if (first || slotError) {
      setError(slotError || "Please complete the highlighted fields.");
      const target = errors.packageSlug ? 1 : errors.goal || errors.customGoal || slotError ? 2 : 3;
      if (target !== step) goStep(target);
      else document.getElementById(`mb-sec-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setSubmitting(true);
    const fail = (msg) => { setError(msg); setSubmitting(false); };
    try {
      const res = await fetch("/api/demo-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(), phone: normalizePhone(phone, phoneCountry), phoneCountry,
          email: email.trim(), address: address.trim(), goal, customGoal: customGoal.trim(),
          packageSlug, notes: notes.trim(), consent, website, slots, source, medium, campaign, turnstileToken,
        }),
      });
      const data = await res.json();
      if (data.code === "TIME_CLASH") {
        goStep(2);
        return fail(data.error);
      }
      if (!res.ok || !data.orderId) return fail(data.error || "Could not start payment. Please try again.");
      if (!(await loadRazorpay())) return fail("Could not load payment window. Check connection and retry.");

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        order_id: data.orderId,
        name: BRAND.name,
        description: selected?.name || "In-home fitness demo",
        prefill: { name: name.trim(), email: email.trim(), contact: toE164(phone, phoneCountry) },
        theme: { color: "#090A0C" },
        handler: async (response) => {
          try {
            await fetch("/api/demo-requests/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
          } catch {}
          router.push(`/demo-request-success?id=${encodeURIComponent(data.leadId)}`);
        },
        modal: { ondismiss: () => setSubmitting(false) },
      });
      rzp.on("payment.failed", () => fail("Payment failed. Please try again."));
      rzp.open();
    } catch {
      fail("Network error. Check your connection and try again.");
    }
  }

  const back = "glass-pill flex h-9 w-9 items-center justify-center rounded-full";
  const link = "text-xs font-semibold underline";
  const day = days.find((d) => d.key === slots[0].date);

  return (
    <div className="mobile-book-demo-app relative flex min-h-dvh flex-col overflow-x-clip md:hidden" style={{ background: p.bg, color: p.text }}>
      <MobileDashboardBackdrop />
      {SITE_KEY && (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setTurnstileReady(true)} />
      )}

      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-3 backdrop-blur-xl" style={{ background: p.glassStrong, borderColor: p.border }}>
        <div className="flex items-center gap-2.5">
          {step === firstStep ? (
            <Link href="/?tab=home" aria-label="Back to Home" className={back} style={GLASS_CARD_STYLE}><ChevronLeft className="h-4 w-4" /></Link>
          ) : (
            <button type="button" aria-label="Previous step" onClick={() => window.history.back()} className={back} style={GLASS_CARD_STYLE}><ChevronLeft className="h-4 w-4" /></button>
          )}
          <div>
            <h1 className="text-base font-extrabold">Book Session</h1>
            <p className="text-[11px]" style={{ color: p.muted }}>Step {step} of 3</p>
          </div>
        </div>
        <Link href="/packages" className={link}>Compare Plans</Link>
      </header>

      <div className="relative z-10 space-y-5 px-4 pb-48 pt-4 mobile-anim-in">
        <input type="text" className="hidden" aria-hidden="true" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />

        {step === 1 && (
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold">Choose your plan</h2>
            <p className="text-xs" style={{ color: p.muted }}>Trainer at your home. Book tomorrow or later. 100% refund if your slot is unavailable.</p>
            {demoPackages.length > 0 && mainPackages.length > 0 && (
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                {[["demo", "Demos"], ["main", "Programs"]].map(([key, label]) => (
                  <button key={key} type="button" onClick={() => setPlanTab(key)} className="rounded-full border py-2" style={chip(planTab === key)}>{label}</button>
                ))}
              </div>
            )}
            {plans.map((k) => (
              <div key={k.slug} className="glass-card space-y-3 rounded-[24px] p-4" style={GLASS_CARD_STYLE}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold">{k.name}</h3>
                    <p className="text-xs" style={{ color: p.muted }}>{[k.sessions, k.duration].filter(Boolean).join(", ")}</p>
                  </div>
                  <div className="text-xl font-black">{formatPrice(k.price)}</div>
                </div>
                {k.badge && <p className="text-xs font-bold" style={{ color: p.accent }}>{k.badge}</p>}
                {k.description && <p className="text-xs" style={{ color: p.muted }}>{k.description}</p>}
                {k.features?.map((f) => (
                  <div key={f} className="flex gap-2 text-xs"><Check className="h-3.5 w-3.5 shrink-0" />{f}</div>
                ))}
                <button
                  type="button"
                  onClick={() => { setPackageSlug(k.slug); clearErr("packageSlug"); setError(""); goStep(2); }}
                  className="w-full rounded-full border py-2.5 text-xs font-extrabold"
                  style={chip(true)}
                >
                  Choose this plan
                </button>
              </div>
            ))}
          </section>
        )}

        {step === 2 && (
          <>
            <section id="mb-sec-goal" className="space-y-2.5">
              <h2 className="text-sm font-extrabold">Your fitness goal</h2>
              <div className="flex flex-wrap gap-2">
                {FITNESS_GOALS.map((g) => (
                  <button key={g} type="button" onClick={() => { setGoal(g); clearErr("goal"); setError(""); }} className="rounded-full border px-3.5 py-2 text-xs font-bold" style={chip(goal === g)}>{g}</button>
                ))}
              </div>
              {goal === "Other" && (
                <input type="text" maxLength={60} value={customGoal} onChange={(e) => { edit(setCustomGoal, "customGoal")(e.target.value); setError(""); }} placeholder="Type your fitness goal" className={INPUT} style={box(fieldErrors.customGoal)} />
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">Pick day and time</h2>
                <button type="button" onClick={() => setCustomDate((v) => !v)} className={link}>Other date</button>
              </div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {days.map((d) => (
                  <button key={d.key} type="button" onClick={() => updateSlot(0, "date", d.key)} className="flex w-[68px] shrink-0 flex-col items-center rounded-2xl border py-2.5 text-[11px]" style={chip(slots[0].date === d.key)}>
                    <span>{d.weekday}</span>
                    <span className="text-base font-black">{d.dayNum}</span>
                    <span>{d.label.split(" ")[0]}</span>
                  </button>
                ))}
              </div>
              {customDate && <input type="date" aria-label="Date" min={minDate} value={slots[0].date} onChange={(e) => updateSlot(0, "date", e.target.value)} className={INPUT} style={box()} />}
              <div className="grid grid-cols-4 gap-1.5">
                {TIMES.map(([value, label]) => (
                  <button key={value} type="button" onClick={() => updateSlot(0, "time", value)} className="rounded-xl border py-2 text-xs font-bold" style={chip(slots[0].time === value)}>{label}</button>
                ))}
                <button type="button" onClick={() => setCustomTime((v) => !v)} className="rounded-xl border py-2 text-xs font-bold" style={chip(false)}>Custom</button>
              </div>
              {customTime && <input type="time" aria-label="Time" value={slots[0].time} onChange={(e) => updateSlot(0, "time", e.target.value)} className={INPUT} style={box()} />}

              <button type="button" onClick={() => setBackup((v) => !v)} className={link}>{backup ? "Hide backup slots" : "Add backup slots (optional)"}</button>
              {backup && [1, 2].map((i) => (
                <div key={i} className="grid grid-cols-2 gap-2">
                  <input type="date" aria-label={`Backup date ${i}`} min={minDate} value={slots[i].date} onChange={(e) => updateSlot(i, "date", e.target.value)} className={INPUT} style={box()} />
                  <input type="time" aria-label={`Backup time ${i}`} value={slots[i].time} onChange={(e) => updateSlot(i, "time", e.target.value)} className={INPUT} style={box()} />
                </div>
              ))}
            </section>
          </>
        )}

        {/* Stays mounted so the Turnstile widget survives going back */}
        <section className={step === 3 ? "space-y-3" : "hidden"}>
          <h2 className="text-sm font-extrabold">Your home details</h2>
          <div className="glass-card space-y-3 rounded-[24px] p-4" style={GLASS_CARD_STYLE}>
            <Field id="name" label="Full name *" icon={User} autoComplete="name" placeholder="Your full name" value={name} onChange={edit(setNameInput, "name")} error={fieldErrors.name} />
            <div id="mb-sec-phone" className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: p.muted }}>Mobile number *</label>
              <PhoneInput
                id="mb-field-phone"
                country={phoneCountry}
                value={phone}
                onChange={(e) => edit(setPhone, "phone")(e.target.value)}
                onCountryChange={(iso) => { setPhoneCountry(iso); setPhone((v) => v.slice(0, getCountry(iso).max)); clearErr("phone"); }}
                hasError={Boolean(fieldErrors.phone)}
              />
              <Err msg={fieldErrors.phone} />
            </div>
            <Field id="email" label="Email address *" icon={Mail} type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={edit(setEmailInput, "email")} error={fieldErrors.email} />
            <Field id="address" label="Home area, city & PIN code *" icon={MapPin} autoComplete="street-address" placeholder="Sector, city & PIN code" value={address} onChange={edit(setAddress, "address")} error={fieldErrors.address} />
            <textarea rows={2} aria-label="Trainer note" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Trainer note (optional): injuries, space, preferences" className={INPUT} style={box()} />
            {SITE_KEY && <div ref={turnstileRef} />}
            <label id="mb-sec-consent" className="flex items-start gap-2.5 text-xs" style={{ color: p.muted }}>
              <input type="checkbox" checked={consent} onChange={(e) => edit(setConsent, "consent")(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#F4F4F5]" />
              <span>I agree that <strong style={{ color: p.text }}>{BRAND.name}</strong> may contact me to confirm trainer availability for my home visit.</span>
            </label>
            <Err msg={fieldErrors.consent} />
            <div className="flex items-center justify-center gap-1.5 text-[11px]" style={{ color: p.muted }}>
              <Lock className="h-3 w-3" /> Secured by Razorpay (UPI, Cards, Netbanking)
            </div>
          </div>
        </section>
      </div>

      {step > 1 && (
        <div className="fixed inset-x-0 bottom-[62px] z-20 border-t px-4 py-2.5 backdrop-blur-xl" style={{ background: p.glassStrong, borderColor: p.border }}>
          <Err msg={error} />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-xs font-extrabold">{selected?.name}</div>
              <div className="truncate text-[11px]" style={{ color: p.muted }}>{day?.label || slots[0].date || "Pick day"}, {timeLabel(slots[0].time)}</div>
              <button type="button" onClick={() => goStep(1)} className={link}>Change plan</button>
            </div>
            <button type="button" disabled={submitting} onClick={step === 2 ? handleContinue : handleSubmit} className="shrink-0 rounded-full border px-5 py-2.5 text-xs font-extrabold disabled:opacity-60" style={chip(true)}>
              {step === 2 ? "Continue" : submitting ? "Processing…" : `Pay ${selected ? formatPrice(selected.price) : ""}`}
            </button>
          </div>
        </div>
      )}

      <MobileBottomNav activeTab="book" />
    </div>
  );
}