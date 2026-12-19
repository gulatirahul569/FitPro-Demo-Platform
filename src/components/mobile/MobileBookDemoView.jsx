"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Dumbbell,
  Lock,
  Mail,
  MapPin,
  Plus,
  Sparkles,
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
import {
  GLASS_CARD_STYLE,
  GLASS_PALETTE,
  getUpcomingDaysIST,
} from "./theme";
import MobileDashboardBackdrop from "./MobileDashboardBackdrop";
import MobileBottomNav from "./MobileBottomNav";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

const QUICK_TIMES = [
  { value: "06:30", label: "6:30 AM" },
  { value: "07:30", label: "7:30 AM" },
  { value: "09:00", label: "9:00 AM" },
  { value: "17:00", label: "5:00 PM" },
  { value: "18:00", label: "6:00 PM" },
  { value: "19:00", label: "7:00 PM" },
  { value: "20:00", label: "8:00 PM" },
];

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

function formatSlotTimeLabel(hhmm) {
  if (!hhmm) return "";
  const matched = QUICK_TIMES.find((t) => t.value === hhmm);
  if (matched) return matched.label;
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export default function MobileBookDemoView({
  packages = [],
  initialPackage = "",
  initialDate = "",
  initialTime = "",
  source = "",
  medium = "",
  campaign = "",
}) {
  const p = GLASS_PALETTE;
  const router = useRouter();
  const { data: session } = useSession();

  const demoPackages = useMemo(
    () => packages.filter((pk) => pk.type === "demo"),
    [packages]
  );
  const mainPackages = useMemo(
    () => packages.filter((pk) => pk.type === "main"),
    [packages]
  );

  const initialMatchedPkg = useMemo(
    () =>
      packages.find((pk) => pk.slug === initialPackage) ||
      demoPackages[0] ||
      packages[0] ||
      null,
    [packages, initialPackage, demoPackages]
  );

  const [planTab, setPlanTab] = useState(
    initialMatchedPkg?.type === "main" && mainPackages.length > 0
      ? "main"
      : "demo"
  );
  const [packageSlug, setPackageSlug] = useState(initialMatchedPkg?.slug || "");
  const [goal, setGoal] = useState("");
  const [customGoal, setCustomGoal] = useState("");

  const minDate = minBookableDateIST();
  const upcomingBookDays = useMemo(() => {
    // Exclude today in IST by starting from tomorrow (index 1..6 of 7 IST days)
    return getUpcomingDaysIST(7).filter((d) => d.key >= minDate);
  }, [minDate]);

  const safeInitDate =
    /^\d{4}-\d{2}-\d{2}$/.test(initialDate) && initialDate >= minDate
      ? initialDate
      : upcomingBookDays[0]?.key || minDate;
  const safeInitTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(initialTime)
    ? initialTime
    : "19:00";

  const [slots, setSlots] = useState([
    { date: safeInitDate, time: safeInitTime },
    { date: "", time: "" },
    { date: "", time: "" },
  ]);
  const [showCustomDate, setShowCustomDate] = useState(
    Boolean(
      safeInitDate &&
        upcomingBookDays.length > 0 &&
        !upcomingBookDays.some((d) => d.key === safeInitDate)
    )
  );
  const [showCustomTime, setShowCustomTime] = useState(
    Boolean(safeInitTime && !QUICK_TIMES.some((t) => t.value === safeInitTime))
  );
  const [showBackupSlots, setShowBackupSlots] = useState(false);

  const [nameInput, setNameInput] = useState(null);
  const [emailInput, setEmailInput] = useState(null);
  const [phone, setPhone] = useState("");
  const [phoneCountry, setPhoneCountry] = useState(DEFAULT_COUNTRY);
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");

  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef(null);

  const name = nameInput !== null ? nameInput : session?.user?.name || "";
  const email = emailInput !== null ? emailInput : session?.user?.email || "";

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileRef.current) return;
    if (
      typeof window !== "undefined" &&
      window.turnstile &&
      turnstileRef.current.childElementCount === 0
    ) {
      window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (t) => setTurnstileToken(t),
        "expired-callback": () => setTurnstileToken(""),
      });
    }
  }, []);

  const visiblePlans =
    planTab === "main" && mainPackages.length > 0
      ? mainPackages
      : demoPackages.length > 0
        ? demoPackages
        : packages;

  const selectedPackage =
    packages.find((pk) => pk.slug === packageSlug) || null;

  const selectedDayMeta = upcomingBookDays.find(
    (d) => d.key === slots[0].date
  );
  const summaryDateText = selectedDayMeta
    ? `${selectedDayMeta.label}`
    : slots[0].date || "Pick day";
  const summaryTimeText = formatSlotTimeLabel(slots[0].time) || "Time";

  const clearErr = (k) => {
    setFieldErrors((curr) => {
      if (!curr[k]) return curr;
      const next = { ...curr };
      delete next[k];
      return next;
    });
  };

  const handlePhoneCountry = (iso) => {
    setPhoneCountry(iso);
    setPhone((prev) => prev.slice(0, getCountry(iso).max));
    clearErr("phone");
  };

  const updateSlot = (idx, key, val) => {
    setSlots((curr) =>
      curr.map((s, i) => (i === idx ? { ...s, [key]: val } : s))
    );
    setError("");
  };

  async function handleSubmit() {
    setError("");

    const errors = {};
    if (!name.trim() || name.trim().length < 2) {
      errors.name = "Please enter your full name.";
    }
    const pMsg = phoneError(phone, phoneCountry);
    if (pMsg) errors.phone = pMsg;

    if (!email.trim() || !EMAIL_RE.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (!address.trim() || address.trim().length < 6) {
      errors.address = "Enter your area, city & PIN code.";
    }
    if (!packageSlug) errors.packageSlug = "Select a plan above.";
    if (!goal) errors.goal = "Tap a fitness goal above.";
    else if (goal === "Other" && customGoal.trim().length < 2) {
      errors.customGoal = "Describe your fitness goal.";
    }
    if (!consent) errors.consent = "Please accept to proceed.";

    const slotError = validateSlots(slots);
    setFieldErrors(errors);

    const firstKey = Object.keys(errors)[0];
    if (firstKey || slotError) {
      setError(slotError || "Please complete the highlighted fields.");
      const targetId = firstKey ? `mb-sec-${firstKey}` : "mb-sec-slots";
      document
        .getElementById(targetId)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/demo-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: normalizePhone(phone, phoneCountry),
          phoneCountry,
          email: email.trim(),
          address: address.trim(),
          goal,
          customGoal: customGoal.trim(),
          packageSlug,
          notes: notes.trim(),
          consent,
          website,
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

      const loaded = await loadRazorpay();
      if (!loaded) {
        setError("Could not load payment window. Check connection and retry.");
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        order_id: data.orderId,
        name: BRAND.name,
        description: selectedPackage?.name || "In-home fitness demo",
        prefill: {
          name: name.trim(),
          email: email.trim(),
          contact: toE164(phone, phoneCountry),
        },
        theme: { color: "#090A0C" },
        handler: async (response) => {
          try {
            await fetch("/api/demo-requests/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
          } catch {}
          router.push(
            `/demo-request-success?id=${encodeURIComponent(data.leadId)}`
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
      setError("Network error. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="mobile-book-demo-app relative flex min-h-dvh flex-col overflow-x-clip md:hidden"
      style={{
        background: `radial-gradient(circle at 80% 10%, rgba(255,255,255,0.06), transparent 45%), ${p.bg}`,
        color: p.text,
      }}
    >
      <MobileDashboardBackdrop />

      {TURNSTILE_SITE_KEY && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={() => {
            if (
              window.turnstile &&
              turnstileRef.current &&
              turnstileRef.current.childElementCount === 0
            ) {
              window.turnstile.render(turnstileRef.current, {
                sitekey: TURNSTILE_SITE_KEY,
                callback: (t) => setTurnstileToken(t),
                "expired-callback": () => setTurnstileToken(""),
              });
            }
          }}
        />
      )}

      {/* Compact Native App Header */}
      <header
        className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-3 backdrop-blur-xl"
        style={{ background: p.glassStrong, borderColor: p.border }}
      >
        <div className="flex items-center gap-2.5">
          <Link
            href="/?tab=home"
            aria-label="Back to Home"
            className="glass-pill flex h-9 w-9 items-center justify-center rounded-full"
            style={GLASS_CARD_STYLE}
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-base font-extrabold leading-tight">
              Book Session
            </h1>
            <p className="text-[11px]" style={{ color: p.muted }}>
              1-on-1 Certified Trainer at Home
            </p>
          </div>
        </div>
        <Link
          href="/packages"
          className="glass-pill rounded-full border px-3 py-1.5 text-xs font-bold"
          style={{
            background: "rgba(255,255,255,0.08)",
            borderColor: p.border,
            color: p.accent,
          }}
        >
          Compare Plans
        </Link>
      </header>

      {/* Scrollable App Content */}
      <div className="relative z-10 space-y-5 px-4 pb-44 pt-4 mobile-anim-in">
        {/* Compact Feature Highlight Pill */}
        <div
          className="glass-card flex items-center gap-3 rounded-[20px] p-3"
          style={{
            background:
              "linear-gradient(135deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.04) 100%)",
            border: `1px solid ${p.border}`,
          }}
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: p.accentSoft, color: p.accent }}
          >
            <Dumbbell className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold">
              Home Demo • Coach Matched Nearby
            </div>
            <div className="mt-0.5 text-[11px]" style={{ color: p.muted }}>
              Book tomorrow or later • 100% refund if slot unavailable
            </div>
          </div>
        </div>

        {/* Honeypot */}
        <div className="hidden" aria-hidden="true">
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        {/* STEP 1: Choose Plan */}
        <section id="mb-sec-packageSlug" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black"
                style={{ background: p.accent, color: p.accentText }}
              >
                1
              </span>
              <h2 className="text-sm font-extrabold">Choose Plan</h2>
            </div>
            {demoPackages.length > 0 && mainPackages.length > 0 && (
              <div
                className="flex rounded-full border p-0.5 text-[11px] font-bold"
                style={GLASS_CARD_STYLE}
              >
                <button
                  type="button"
                  onClick={() => setPlanTab("demo")}
                  className="rounded-full px-2.5 py-1 transition"
                  style={{
                    background: planTab === "demo" ? p.accent : "transparent",
                    color: planTab === "demo" ? p.accentText : p.muted,
                  }}
                >
                  Demos
                </button>
                <button
                  type="button"
                  onClick={() => setPlanTab("main")}
                  className="rounded-full px-2.5 py-1 transition"
                  style={{
                    background: planTab === "main" ? p.accent : "transparent",
                    color: planTab === "main" ? p.accentText : p.muted,
                  }}
                >
                  Programs
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {visiblePlans.map((pk) => {
              const selected = pk.slug === packageSlug;
              return (
                <button
                  key={pk.slug}
                  type="button"
                  onClick={() => {
                    setPackageSlug(pk.slug);
                    clearErr("packageSlug");
                  }}
                  className="glass-card flex w-full items-center justify-between gap-3 rounded-[20px] p-3.5 text-left transition"
                  style={{
                    background: selected
                      ? "linear-gradient(135deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.06) 100%)"
                      : p.glass,
                    border: `1.5px solid ${selected ? p.accent : p.border}`,
                  }}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-extrabold">
                        {pk.name}
                      </span>
                      {pk.badge && (
                        <span
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ background: p.accentSoft, color: p.accent }}
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          {pk.badge}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-xs" style={{ color: p.muted }}>
                      {pk.sessions || "Guided Home Training"}
                      {pk.duration ? ` • ${pk.duration}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-right">
                      <div className="text-base font-black tabular-nums">
                        {formatPrice(pk.price)}
                      </div>
                    </div>
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full border transition"
                      style={{
                        background: selected ? p.accent : "transparent",
                        color: selected ? p.accentText : "transparent",
                        borderColor: selected ? p.accent : p.border,
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          {fieldErrors.packageSlug && (
            <p role="alert" className="text-xs text-red-400">
              {fieldErrors.packageSlug}
            </p>
          )}
        </section>

        {/* STEP 2: Fitness Goal Chips */}
        <section id="mb-sec-goal" className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black"
              style={{ background: p.accent, color: p.accentText }}
            >
              2
            </span>
            <h2 className="text-sm font-extrabold">Your Fitness Goal</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {FITNESS_GOALS.map((g) => {
              const active = goal === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setGoal(g);
                    clearErr("goal");
                  }}
                  className="rounded-full border px-3.5 py-2 text-xs font-bold transition"
                  style={{
                    background: active ? p.accent : "rgba(255,255,255,0.06)",
                    color: active ? p.accentText : p.text,
                    borderColor: active ? p.accent : p.border,
                  }}
                >
                  {g}
                </button>
              );
            })}
          </div>

          {fieldErrors.goal && (
            <p role="alert" className="text-xs text-red-400">
              {fieldErrors.goal}
            </p>
          )}

          {goal === "Other" && (
            <div id="mb-sec-customGoal" className="space-y-1.5 pt-1">
              <input
                type="text"
                maxLength={60}
                value={customGoal}
                onChange={(e) => {
                  setCustomGoal(e.target.value);
                  clearErr("customGoal");
                }}
                placeholder="Type your fitness goal (e.g. marathon prep)"
                className="w-full rounded-2xl border px-3.5 py-3 text-sm outline-none placeholder:text-zinc-500"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderColor: fieldErrors.customGoal
                    ? "#F87171"
                    : p.border,
                  color: p.text,
                }}
              />
              {fieldErrors.customGoal && (
                <p role="alert" className="text-xs text-red-400">
                  {fieldErrors.customGoal}
                </p>
              )}
            </div>
          )}
        </section>

        {/* STEP 3: App Calendar Chips & Time Slot Pills */}
        <section id="mb-sec-slots" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black"
                style={{ background: p.accent, color: p.accentText }}
              >
                3
              </span>
              <h2 className="text-sm font-extrabold">Pick Day &amp; Time</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomDate((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: p.muted }}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {showCustomDate ? "Hide Calendar" : "Other Date"}
            </button>
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {upcomingBookDays.map((d, idx) => {
              const active = slots[0].date === d.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => updateSlot(0, "date", d.key)}
                  className="flex w-[68px] shrink-0 flex-col items-center rounded-2xl border py-2.5 transition"
                  style={{
                    background: active ? p.accent : "rgba(255,255,255,0.06)",
                    color: active ? p.accentText : p.text,
                    borderColor: active ? p.accent : p.border,
                  }}
                >
                  <span
                    className="text-[10px] font-bold uppercase"
                    style={{
                      color: active ? p.accentText : p.muted,
                    }}
                  >
                    {idx === 0 ? "TOM" : d.weekday}
                  </span>
                  <span className="mt-0.5 text-base font-black leading-none">
                    {d.dayNum}
                  </span>
                  <span className="mt-0.5 text-[10px] font-medium">
                    {d.label.split(" ")[0]}
                  </span>
                </button>
              );
            })}
          </div>

          {showCustomDate && (
            <input
              type="date"
              min={minDate}
              value={slots[0].date}
              onChange={(e) => updateSlot(0, "date", e.target.value)}
              className="w-full rounded-2xl border px-3.5 py-2.5 text-sm outline-none [color-scheme:dark]"
              style={{
                background: "rgba(255,255,255,0.06)",
                borderColor: p.border,
                color: p.text,
              }}
            />
          )}

          {/* Quick Time Pills */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: p.muted }}>
                Preferred Time
              </span>
              <button
                type="button"
                onClick={() => setShowCustomTime((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold"
                style={{ color: p.muted }}
              >
                <Clock className="h-3.5 w-3.5" />
                {showCustomTime ? "Hide Custom" : "Custom Time"}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_TIMES.map((t) => {
                const active = slots[0].time === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => updateSlot(0, "time", t.value)}
                    className="rounded-xl border py-2 text-xs font-bold transition"
                    style={{
                      background: active
                        ? p.accent
                        : "rgba(255,255,255,0.06)",
                      color: active ? p.accentText : p.text,
                      borderColor: active ? p.accent : p.border,
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowCustomTime((v) => !v)}
                className="rounded-xl border py-2 text-xs font-bold transition"
                style={{
                  background: showCustomTime
                    ? "rgba(255,255,255,0.16)"
                    : "rgba(255,255,255,0.04)",
                  color: p.muted,
                  borderColor: p.border,
                }}
              >
                Custom
              </button>
            </div>
            {showCustomTime && (
              <input
                type="time"
                value={slots[0].time}
                onChange={(e) => updateSlot(0, "time", e.target.value)}
                className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-sm outline-none [color-scheme:dark]"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderColor: p.border,
                  color: p.text,
                }}
              />
            )}
          </div>

          {/* Optional Backup Choices */}
          <div>
            <button
              type="button"
              onClick={() => setShowBackupSlots((v) => !v)}
              className="flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-semibold"
              style={GLASS_CARD_STYLE}
            >
              <span>Add backup slots (optional, +2 choices)</span>
              {showBackupSlots ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showBackupSlots && (
              <div className="mt-2 space-y-2">
                {[1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="glass-card grid grid-cols-2 gap-2 rounded-2xl p-3"
                    style={GLASS_CARD_STYLE}
                  >
                    <div className="col-span-2 text-[11px] font-bold" style={{ color: p.muted }}>
                      Backup Choice {idx}
                    </div>
                    <input
                      type="date"
                      min={minDate}
                      value={slots[idx].date}
                      onChange={(e) => updateSlot(idx, "date", e.target.value)}
                      className="rounded-xl border px-2.5 py-2 text-xs outline-none [color-scheme:dark]"
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        borderColor: p.border,
                        color: p.text,
                      }}
                    />
                    <input
                      type="time"
                      value={slots[idx].time}
                      onChange={(e) => updateSlot(idx, "time", e.target.value)}
                      className="rounded-xl border px-2.5 py-2 text-xs outline-none [color-scheme:dark]"
                      style={{
                        background: "rgba(255,255,255,0.06)",
                        borderColor: p.border,
                        color: p.text,
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* STEP 4: Visit Details */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black"
              style={{ background: p.accent, color: p.accentText }}
            >
              4
            </span>
            <h2 className="text-sm font-extrabold">Your Home Details</h2>
          </div>

          <div
            className="glass-card space-y-3 rounded-[24px] p-4"
            style={GLASS_CARD_STYLE}
          >
            <div id="mb-sec-name" className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: p.muted }}>
                Full Name *
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: p.muted }}
                />
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    clearErr("name");
                  }}
                  placeholder="Your full name"
                  className="w-full rounded-2xl border py-2.5 pl-10 pr-3 text-sm outline-none placeholder:text-zinc-500"
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    borderColor: fieldErrors.name ? "#F87171" : p.border,
                    color: p.text,
                  }}
                />
              </div>
              {fieldErrors.name && (
                <p role="alert" className="text-xs text-red-400">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div id="mb-sec-phone" className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: p.muted }}>
                Mobile Number *
              </label>
              <PhoneInput
                id="mb-field-phone"
                country={phoneCountry}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearErr("phone");
                }}
                onCountryChange={handlePhoneCountry}
                hasError={Boolean(fieldErrors.phone)}
              />
              {fieldErrors.phone && (
                <p role="alert" className="text-xs text-red-400">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <div id="mb-sec-email" className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: p.muted }}>
                Email Address *
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: p.muted }}
                />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    clearErr("email");
                  }}
                  placeholder="you@example.com"
                  className="w-full rounded-2xl border py-2.5 pl-10 pr-3 text-sm outline-none placeholder:text-zinc-500"
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    borderColor: fieldErrors.email ? "#F87171" : p.border,
                    color: p.text,
                  }}
                />
              </div>
              {fieldErrors.email && (
                <p role="alert" className="text-xs text-red-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div id="mb-sec-address" className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: p.muted }}>
                Home Area, City &amp; PIN Code *
              </label>
              <div className="relative">
                <MapPin
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: p.muted }}
                />
                <input
                  type="text"
                  autoComplete="street-address"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    clearErr("address");
                  }}
                  placeholder="Sector, City & PIN code"
                  className="w-full rounded-2xl border py-2.5 pl-10 pr-3 text-sm outline-none placeholder:text-zinc-500"
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    borderColor: fieldErrors.address ? "#F87171" : p.border,
                    color: p.text,
                  }}
                />
              </div>
              {fieldErrors.address && (
                <p role="alert" className="text-xs text-red-400">
                  {fieldErrors.address}
                </p>
              )}
            </div>

            {!showNotes ? (
              <button
                type="button"
                onClick={() => setShowNotes(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: p.accent }}
              >
                <Plus className="h-3.5 w-3.5" /> Add trainer note (optional)
              </button>
            ) : (
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any injury notes, space limits, or preference..."
                className="w-full rounded-2xl border px-3.5 py-2.5 text-sm outline-none placeholder:text-zinc-500"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderColor: p.border,
                  color: p.text,
                }}
              />
            )}

            {TURNSTILE_SITE_KEY && <div ref={turnstileRef} />}

            <label
              id="mb-sec-consent"
              className="flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-xs"
              style={{
                background: "rgba(255,255,255,0.04)",
                borderColor: fieldErrors.consent ? "#F87171" : p.border,
              }}
            >
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  clearErr("consent");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#F4F4F5]"
              />
              <span className="leading-relaxed" style={{ color: p.muted }}>
                I agree that <strong style={{ color: p.text }}>{BRAND.name}</strong>{" "}
                may contact me to confirm trainer availability for my home visit.
              </span>
            </label>
            {fieldErrors.consent && (
              <p role="alert" className="text-xs text-red-400">
                {fieldErrors.consent}
              </p>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-300"
              >
                {error}
              </div>
            )}

            <div
              className="flex items-center justify-center gap-1.5 text-[11px]"
              style={{ color: p.muted }}
            >
              <Lock className="h-3 w-3" /> Secured by Razorpay (UPI, Cards, Netbanking)
            </div>
          </div>
        </section>
      </div>

      {/* Sticky App Booking Action Dock */}
      <div
        className="fixed inset-x-0 bottom-[62px] z-20 border-t px-4 py-2.5 backdrop-blur-xl md:hidden"
        style={{
          background: p.glassStrong,
          borderColor: p.border,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-extrabold">
              {selectedPackage?.name || "Select a Plan"}
            </div>
            <div className="truncate text-[11px]" style={{ color: p.muted }}>
              {summaryDateText} • {summaryTimeText}
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="shrink-0 rounded-full px-5 py-2.5 text-xs font-extrabold shadow-lg transition hover:opacity-95 disabled:opacity-60"
            style={{ background: p.accent, color: p.accentText }}
          >
            {submitting
              ? "Processing…"
              : selectedPackage
                ? `Pay ${formatPrice(selectedPackage.price)} →`
                : "Book Demo →"}
          </button>
        </div>
      </div>

      <MobileBottomNav activeTab="book" />
    </div>
  );
}
