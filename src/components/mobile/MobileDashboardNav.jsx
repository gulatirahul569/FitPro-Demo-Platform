"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  CalendarPlus,
  ClipboardList,
  Dumbbell,
  Home,
  LayoutDashboard,
  Package,
  Settings,
  User,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { FEATURES } from "@/lib/features";
import { GLASS_PALETTE } from "./theme";

function getDashboardTabs(pathname) {
  if (pathname.startsWith("/trainer/")) {
    return [
      { href: "/trainer/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/trainer/sessions", label: "Sessions", icon: Calendar },
      { href: "/trainer/schedule", label: "Schedule", icon: ClipboardList },
      { href: "/trainer/videos", label: "Videos", icon: Video },
      { href: "/trainer/earnings", label: "Earnings", icon: Wallet },
    ];
  }

  if (pathname.startsWith("/sales/")) {
    return [
      { href: "/?tab=home", label: "App", icon: Home, exact: true },
      { href: "/sales/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/sales/leads", label: "Leads", icon: ClipboardList },
      { href: "/sales/demo-bookings", label: "Demos", icon: Calendar },
      { href: "/sales/settings", label: "Settings", icon: Settings },
    ];
  }

  if (pathname.startsWith("/admin/")) {
    return [
      { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/trainers", label: "Trainers", icon: Dumbbell },
      { href: "/admin/bookings", label: "Bookings", icon: Calendar },
      { href: "/admin/packages", label: "Packages", icon: Package },
    ];
  }

  if (pathname.startsWith("/gym-owner/")) {
    return [
      { href: "/?tab=home", label: "App", icon: Home, exact: true },
      { href: "/gym-owner/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/gym-owner/profile", label: "Profile", icon: User },
      { href: "/gym-owner/trainers", label: "Trainers", icon: Users },
      { href: "/gym-owner/settings", label: "Settings", icon: Settings },
    ];
  }

  // Default: Customer account (/user/*)
  return [
    { href: "/?tab=home", label: "App", icon: Home, exact: true },
    { href: "/user/dashboard", label: "Overview", icon: LayoutDashboard },
    FEATURES.directBooking
      ? { href: "/user/bookings", label: "Bookings", icon: Calendar }
      : {
          href: "/book-demo",
          label: "Book Demo",
          icon: CalendarPlus,
          highlight: true,
        },
    ...(FEATURES.customerPackagePage
      ? [{ href: "/user/package", label: "Package", icon: LayoutDashboard }]
      : []),
    { href: "/user/videos", label: "Videos", icon: Video },
    { href: "/user/profile", label: "Profile", icon: User },
  ];
}

export default function MobileDashboardNav() {
  const pathname = usePathname() || "";
  const p = GLASS_PALETTE;
  const tabs = getDashboardTabs(pathname);

  return (
    <nav
      aria-label="Dashboard Mobile Navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t backdrop-blur-xl md:hidden"
      style={{
        background: p.glassStrong,
        borderColor: p.border,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="grid grid-cols-5 px-2 pt-2 pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === "/"
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          if (tab.highlight) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-0.5 transition"
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full shadow-sm"
                  style={{ background: p.accent, color: p.accentText }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span
                  className="whitespace-nowrap text-[10px] font-bold"
                  style={{ color: p.accent }}
                >
                  {tab.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition"
              style={{ color: active ? p.accent : p.muted }}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
              <span className="whitespace-nowrap text-[11px] font-semibold">
                {tab.label}
              </span>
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
