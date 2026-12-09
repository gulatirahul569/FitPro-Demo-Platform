"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  User,
  Video,
  Users,
  Calendar,
  Clock,
  Star,
  Wallet,
  Settings,
  ArrowLeft,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Trophy,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import { FEATURES } from "@/lib/features";
import NotificationBell from "@/components/notifications/NotificationBell";

const VERIFIED_STAGES = new Set(["verified", "listing_requested", "listed"]);

const allNavItems = [
  { href: "/trainer/onboarding", label: "Onboarding & KYC", icon: ShieldCheck, flag: "trainerVerification", allowOnboarding: true },
  { href: "/trainer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trainer/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/trainer/profile", label: "My Profile", icon: User, allowOnboarding: true },
  { href: "/trainer/videos", label: "My Videos", icon: Video },
  { href: "/trainer/clients", label: "My Clients", icon: Users },
  { href: "/trainer/bookings", label: "Bookings", icon: Calendar, flag: "directBooking" },
  { href: "/trainer/demo-bookings", label: "Demo-Bookings", icon: Calendar },
  { href: "/trainer/reviews", label: "Reviews", icon: Star },
  { href: "/trainer/schedule", label: "Schedule", icon: Clock },
  { href: "/trainer/earnings", label: "Earnings", icon: Wallet },
  { href: "/trainer/settings", label: "Settings", icon: Settings },
];

export default function TrainerShell({ children, onboardingStage = null }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState(null);
  const pendingHref =
    pendingNav && pendingNav.fromPath === pathname ? pendingNav.href : null;

  const isOnboardingLocked =
    FEATURES.trainerVerification && !VERIFIED_STAGES.has(String(onboardingStage || ""));

  const navItems = allNavItems.filter((item) => {
    if (item.flag && !FEATURES[item.flag]) return false;
    if (isOnboardingLocked) return Boolean(item.allowOnboarding);
    return true;
  });

  const handleLogout = async () => {
    setSidebarOpen(false);
    await signOut({ callbackUrl: "/" });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-x-0 top-0 bottom-16 z-30 bg-black/50 md:bottom-0 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 bottom-16 md:bottom-0 lg:h-screen left-0 w-64 bg-white border-r border-gray-200 flex flex-col z-40 transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-20 flex items-center justify-between px-6 border-b border-gray-100">
          <Link href="/" className="text-xl font-extrabold text-[#86bb27]">
            <img src="/logo1.webp" alt="KP WELLORA" className="h-10" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-gray-500"
          >
            <X size={22} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-6 flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
            const isPending = pendingHref === item.href && !isActive;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.href === "/trainer/dashboard" ? undefined : false}
                onClick={() => {
                  setSidebarOpen(false);
                  if (!isActive) {
                    setPendingNav({ href: item.href, fromPath: pathname });
                  }
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-black text-white"
                    : isPending
                    ? "bg-gray-100 text-black"
                    : "text-gray-600 hover:bg-gray-100 hover:text-black"
                }`}
              >
                <Icon size={18} />
                <span className="flex-1">{item.label}</span>
                {isPending && <Loader2 size={14} className="animate-spin shrink-0" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <Link
            href="/"
            className="hidden items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-black transition-colors lg:flex"
          >
            <ArrowLeft size={18} />
            Back to Website
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors lg:hidden"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <div className="sticky top-0 z-30 h-0">
          <div className="absolute right-3 top-3 lg:right-5 lg:top-2">
            <NotificationBell />
          </div>
        </div>

        <div className="lg:hidden sticky top-0 z-20 h-16 bg-white border-b border-gray-200 flex items-center px-4">
          <button type="button" onClick={() => setSidebarOpen(true)} className="text-gray-700">
            <Menu size={24} />
          </button>
          <span className="ml-4 font-semibold text-black">Trainer Dashboard</span>
        </div>

        <main className="p-4 md:p-8 lg:pt-12">{children}</main>
      </div>
    </div>
  );
}
