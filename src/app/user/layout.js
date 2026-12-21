"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  User,
  Calendar,
  Dumbbell,
  Settings,
  ArrowLeft,
  LogOut,
  Menu,
  X,
  PlayCircle, // add this
} from "lucide-react";
import { useState } from "react";
import { FEATURES } from "@/lib/features";
import MobileDashboardBackdrop from "@/components/mobile/MobileDashboardBackdrop";

const allNavItems = [
  { href: "/user/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/user/profile", label: "My Profile", icon: User },
  { href: "/user/package", label: "My Package", icon: Dumbbell, flag: "customerPackagePage" },
  { href: "/user/bookings", label: "My Bookings", icon: Calendar, flag: "directBooking" },
  { href: "/user/training", label: "My Training", icon: Dumbbell, flag: "directBooking" },
  { href: "/user/videos", label: "Session Videos", icon: PlayCircle }, // new
  { href: "/user/settings", label: "Settings", icon: Settings },
];

const navItems = allNavItems.filter((item) => !item.flag || FEATURES[item.flag]);

export default function UserLayout({ children }) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState(null);
  const sidebarOpen = openPath === pathname;
  const setSidebarOpen = (open) => setOpenPath(open ? pathname : null);

  const handleLogout = async () => {
    setSidebarOpen(false);

    await signOut({
      callbackUrl: "/",
    });
  };

  return (
    <div className="mobile-dashboard-shell relative min-h-screen bg-[#090A0C] text-[#FAFAFA] md:bg-gray-50 md:text-inherit flex">
      <MobileDashboardBackdrop />
      {/* Mobile overlay — stops above the fixed BottomNav (bottom-16,
          matching its own md: breakpoint) and sits below it in
          z-index, so the tab bar stays visible and tappable. */}
      {sidebarOpen && (
        <div
          className="fixed inset-x-0 top-0 bottom-16 z-30 bg-black/60 md:bottom-0 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 bottom-16 md:bottom-0 lg:h-screen left-0 w-64 bg-[#121418]/95 backdrop-blur-xl border-r border-white/15 text-[#FAFAFA] md:bg-white md:border-gray-200 md:text-inherit flex flex-col z-40 transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-20 flex items-center justify-between px-6 border-b border-white/10 md:border-gray-100">
          <Link href="/" className="text-xl font-extrabold text-[#F4F4F5] md:text-[#86bb27]">
            KP <span className="text-zinc-400 md:text-black">WELLORA</span>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-zinc-400 md:text-gray-500">
            <X size={22} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-6 flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl md:rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#F4F4F5] text-[#090A0C] font-semibold md:bg-black md:text-white"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white md:text-gray-600 md:hover:bg-gray-100 md:hover:text-black"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Back to Website (desktop) / Logout (mobile) */}
        <div className="p-4 border-t border-white/10 md:border-gray-100">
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
            className="flex w-full items-center gap-2 px-4 py-3 rounded-xl md:rounded-lg text-sm font-medium text-red-400 hover:bg-red-500/10 md:text-red-500 md:hover:bg-red-50 md:hover:text-red-600 transition-colors lg:hidden"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <div className="relative z-10 flex-1 min-w-0">
        <div className="lg:hidden sticky top-0 z-20 h-16 bg-[rgba(34,36,42,0.82)] backdrop-blur-xl border-b border-white/15 md:bg-white md:border-gray-200 flex items-center px-4">
          <button onClick={() => setSidebarOpen(true)} className="text-zinc-200 md:text-gray-700">
            <Menu size={24} />
          </button>
          <span className="ml-4 font-semibold text-[#FAFAFA] md:text-black">My Account</span>
        </div>

        <main className="mobile-dashboard-main p-4 pb-24 md:p-8">{children}</main>
      </div>
    </div>
  );
}