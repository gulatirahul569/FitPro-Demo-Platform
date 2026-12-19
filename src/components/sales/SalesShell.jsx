"use client";

import NotificationBell from "@/components/notifications/NotificationBell";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  ClipboardList,
  ArrowLeft,
  LogOut,
  Menu,
  Settings,
  X,
  Loader2,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import MobileDashboardBackdrop from "@/components/mobile/MobileDashboardBackdrop";

const navItems = [
  { href: "/sales/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/sales/leads", label: "Leads", icon: ClipboardList },
  { href: "/sales/demo-bookings", label: "Demo-booking", icon: ClipboardList },
  { href: "/sales/settings", label: "Settings", icon: Settings },
];

export default function SalesShell({ children }) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState(null);
  const sidebarOpen = openPath === pathname;
  const setSidebarOpen = (open) => setOpenPath(open ? pathname : null);
  const [pendingNav, setPendingNav] = useState(null);
  const pendingHref =
    pendingNav && pendingNav.fromPath === pathname ? pendingNav.href : null;

  const handleLogout = async () => {
    setSidebarOpen(false);
    await signOut({ callbackUrl: "/" });
  };

  return (
    <div className="mobile-dashboard-shell relative flex min-h-screen bg-[#090A0C] text-[#FAFAFA] md:bg-gray-50 md:text-inherit">
      <MobileDashboardBackdrop />
      {sidebarOpen && (
        <div
          className="fixed inset-x-0 top-0 bottom-16 z-30 bg-black/60 md:bottom-0 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed bottom-16 left-0 top-0 z-40 flex w-64 flex-col border-r border-white/15 bg-[#121418]/95 backdrop-blur-xl text-[#FAFAFA] md:border-gray-200 md:bg-white md:text-inherit transition-transform duration-300 md:bottom-0 lg:sticky lg:h-screen ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-18 items-center justify-between border-b border-white/10 md:border-gray-100 px-6">
          <Link href="/" className="text-xl font-extrabold text-[#F4F4F5] md:text-black">
            {BRAND.nameParts[0]}
            <span className="text-zinc-400 md:text-gray-400">{BRAND.nameParts[1]}</span>
          </Link>

          <button
            onClick={() => setSidebarOpen(false)}
            className="text-zinc-400 md:text-gray-500 transition-colors hover:text-white md:hover:text-black lg:hidden"
          >
            <X size={22} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-6">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            const isPending = pendingHref === item.href && !isActive;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.href === "/sales/settings" ? false : undefined}
                onClick={() => {
                  setSidebarOpen(false);
                  if (!isActive) {
                    setPendingNav({ href: item.href, fromPath: pathname });
                  }
                }}
                className={`flex items-center gap-3 rounded-xl md:rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#F4F4F5] text-[#090A0C] font-semibold md:bg-black md:text-white"
                    : isPending
                    ? "bg-white/15 text-white md:bg-gray-100 md:text-black"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white md:text-gray-600 md:hover:bg-gray-100 md:hover:text-black"
                }`}
              >
                <Icon size={18} />
                <span className="flex-1">{item.label}</span>
                {isPending && <Loader2 size={14} className="animate-spin shrink-0" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 md:border-gray-100 p-4">
          <Link
            href="/"
            className="hidden items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-black lg:flex"
          >
            <ArrowLeft size={18} />
            Back to Website
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl md:rounded-lg px-4 py-3 text-sm font-medium text-red-400 hover:bg-red-500/10 md:text-red-500 transition-colors md:hover:bg-red-50 md:hover:text-red-600 lg:hidden"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <div className="relative z-10 min-w-0 flex-1">
        {/* The bell stays at the top right while you scroll and takes no space of its own. */}
        <div className="sticky top-0 z-30 h-0">
          <div className="absolute right-3 top-3 lg:right-5 lg:top-2">
            <NotificationBell />
          </div>
        </div>

        {/* Menu bar for phones and tablets only */}
        <div className="sticky top-0 z-20 flex h-16 items-center border-b border-white/15 bg-[rgba(34,36,42,0.82)] backdrop-blur-xl md:border-gray-200 md:bg-white px-4 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-zinc-200 md:text-gray-700 transition-colors hover:text-white md:hover:text-black"
          >
            <Menu size={24} />
          </button>
          <span className="ml-4 font-semibold text-[#FAFAFA] md:text-black">Sales Dashboard</span>
        </div>

        <main className="mobile-dashboard-main p-4 pb-24 md:p-8 lg:pt-12">{children}</main>
      </div>
    </div>
  );
}