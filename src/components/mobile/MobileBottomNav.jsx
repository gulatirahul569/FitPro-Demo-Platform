"use client";

import Link from "next/link";
import { Calendar, CalendarPlus, Dumbbell, Home, User } from "lucide-react";
import { GLASS_PALETTE } from "./theme";

export const MOBILE_TABS = [
  { key: "home", label: "Home", href: "/?tab=home", icon: Home },
  { key: "workouts", label: "Workouts", href: "/videos", icon: Dumbbell },
  {
    key: "book",
    label: "Book Demo",
    href: "/book-demo",
    icon: CalendarPlus,
    highlight: true,
  },
  { key: "schedule", label: "Schedule", href: "/?tab=schedule", icon: Calendar },
  { key: "profile", label: "Profile", href: "/?tab=profile", icon: User },
];

export default function MobileBottomNav({ activeTab = "", onSelectTab }) {
  const p = GLASS_PALETTE;

  return (
    <nav
      aria-label="Mobile App Navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-xl md:hidden"
      style={{
        background: p.glassStrong,
        borderColor: p.border,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="grid grid-cols-5 px-2 pt-2 pb-1">
        {MOBILE_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;

          if (t.highlight) {
            return (
              <Link
                key={t.key}
                data-guide={t.key}
                href={t.href}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-0.5 transition"
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition-transform"
                  style={{
                    background: p.accent,
                    color: p.accentText,
                    transform: active ? "scale(1.08)" : undefined,
                  }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span
                  className="whitespace-nowrap text-[10px] font-bold"
                  style={{ color: p.accent }}
                >
                  {t.label}
                </span>
              </Link>
            );
          }

          const content = (
            <>
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
              <span className="text-[11px] font-semibold">{t.label}</span>
            </>
          );
          const sharedClass =
            "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition";
          const sharedStyle = { color: active ? p.accent : p.muted };

          if (typeof onSelectTab === "function") {
            return (
              <button
                key={t.key}
                data-guide={t.key}
                type="button"
                onClick={() => onSelectTab(t.key)}
                className={sharedClass}
                style={sharedStyle}
              >
                {content}
              </button>
            );
          }

          return (
            <Link
              key={t.key}
              data-guide={t.key}
              href={t.href}
              className={sharedClass}
              style={sharedStyle}
            >
              {content}
            </Link>
          );
        })}
      </div>
      <div className="flex justify-center py-1">
        <div className="h-1 w-28 rounded-full bg-white/35" />
      </div>
    </nav>
  );
}
