"use client";

import Image from "next/image";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { CircleHelp, LogIn, LogOut, LayoutDashboard } from "lucide-react";
import { GLASS_CARD_STYLE, GLASS_PALETTE, MOBILE_IMAGES } from "./theme";
import { formatPrice } from "@/lib/packages";

const APP_LINKS = [
  ["/packages", "Packages & Pricing"],
  ["/trainers", "Browse Certified Trainers"],
  ["/faq", "FAQs & Training Guide"],
  ["/privacy", "Privacy Policy & Terms"],
];

export default function ProfileScreen({
  isLoggedIn = false,
  user = null,
  enrollment = null,
  latestLead = null,
  nextBooking = null,
  lowestDemoPrice = 399,
  onOpenBook,
  onOpenChat,
  onReplayWelcome,
}) {
  const p = GLASS_PALETTE;
  const displayName = user?.name || "KP Wellora Guest";
  const role = user?.role || "user";
  const dashboardHref = `/${role}/dashboard`;

  const planTitle =
    enrollment?.packageName ||
    latestLead?.packageName ||
    `Starter Home Demo (${formatPrice(lowestDemoPrice)})`;

  const planBadge = enrollment?.sessionsTotal
    ? `${enrollment.sessionsUsed || 0}/${enrollment.sessionsTotal} Sessions`
    : enrollment?.status || latestLead?.status || "Ready to Start";

  // Show a trainer only for an accepted booking that is today or later (IST)
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const confirmed =
    nextBooking?.status === "Confirmed" && nextBooking.date >= today
      ? nextBooking
      : null;

  const planSub = confirmed
    ? `Matched Trainer: ${confirmed.trainerName} • ${confirmed.date} at ${confirmed.time}`
    : latestLead || enrollment || nextBooking
    ? "Your trainer will appear here once one accepts your booking."
    : "Personalized 1-on-1 in-home fitness coaching matched to your location.";

  return (
    <div className="space-y-3.5 px-4 pb-4 mobile-anim-in">
      {/* Header */}
      <div data-guide="account" className="flex items-center justify-between gap-3 pt-2">
        <div className="flex min-w-0 items-center gap-3">
          <Image
            src={user?.image || MOBILE_IMAGES.coach}
            alt={displayName}
            width={56}
            height={56}
            unoptimized
            className="h-14 w-14 shrink-0 rounded-full border-2 object-cover"
            style={{ borderColor: p.accent }}
          />
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold leading-tight">{displayName}</h1>
            <div className="text-xs" style={{ color: p.muted }}>
              {isLoggedIn
                ? `${user?.email || ""} • ${role}`
                : "Sync bookings & progress"}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("kpwellora:open-guide"))}
          aria-label="Show app guide"
          className="glass-pill ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ ...GLASS_CARD_STYLE, color: p.accent }}
        >
          <CircleHelp className="h-4 w-4" />
        </button>

        {isLoggedIn && (
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            aria-label="Sign out"
            className="glass-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
            style={{ ...GLASS_CARD_STYLE, color: p.muted }}
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Auth actions for guests */}
      {!isLoggedIn && (
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/login"
            className="flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold"
            style={{ background: p.accent, color: p.accentText }}
          >
            <LogIn className="h-3.5 w-3.5" />
            Login
          </Link>
          <Link
            href="/register"
            className="glass-pill flex items-center justify-center rounded-full border py-2.5 text-xs font-semibold"
            style={{ ...GLASS_CARD_STYLE, color: p.text }}
          >
            Create Account
          </Link>
        </div>
      )}

      {/* Dashboard shortcut */}
      {isLoggedIn && (
        <Link
          href={dashboardHref}
          className="glass-card flex items-center justify-between rounded-[22px] p-3.5 text-xs font-bold transition hover:bg-white/10"
          style={GLASS_CARD_STYLE}
        >
          <span className="inline-flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4" style={{ color: p.accent }} />
            Open Full {role.charAt(0).toUpperCase() + role.slice(1)} Dashboard
          </span>
          <span style={{ color: p.accent }}>→</span>
        </Link>
      )}

      {/* Active plan */}
      <div data-guide="plan" className="glass-card space-y-2.5 rounded-[24px] p-4" style={GLASS_CARD_STYLE}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold">Active Plan</span>
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-bold"
            style={{ background: p.accent, color: p.accentText }}
          >
            {planBadge}
          </span>
        </div>
        <div className="text-sm font-extrabold">{planTitle}</div>
        <div className="text-xs" style={{ color: p.muted }}>
          {planSub}
        </div>
        <button
          type="button"
          onClick={onOpenBook}
          className="w-full rounded-xl border py-2.5 text-xs font-bold transition hover:bg-white/10"
          style={{ background: "rgba(255,255,255,0.06)", borderColor: p.border }}
        >
          Manage / Book New Demo
        </button>
      </div>

      {/* Support */}
      <div
        data-guide="support"
        className="glass-card flex items-center justify-between gap-3 rounded-[24px] p-4"
        style={GLASS_CARD_STYLE}
      >
        <div>
          <div className="text-sm font-bold">Coach &amp; WhatsApp Support</div>
          <div className="text-xs" style={{ color: p.muted }}>
            Direct help without floating popups
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenChat}
          className="shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold"
          style={{ background: p.accent, color: p.accentText }}
        >
          Chat
        </button>
      </div>

      {/* App links */}
      <div data-guide="links" className="glass-card space-y-1 rounded-[24px] p-4 text-xs" style={GLASS_CARD_STYLE}>
        {APP_LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="flex justify-between border-b py-2"
            style={{ borderColor: p.border }}
          >
            <span>{label}</span>
            <span style={{ color: p.muted }}>→</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={onReplayWelcome}
          className="flex w-full justify-between pt-2 text-left font-semibold"
          style={{ color: p.accent }}
        >
          <span>Replay Onboarding Screen</span>
          <span>→</span>
        </button>
      </div>
    </div>
  );
}