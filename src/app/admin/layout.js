"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Users,
  Dumbbell,
  ClipboardList,
  Video,
  User,
  Calendar,
  CreditCard,
  Building2,
  Settings,
  ClipboardCheck,
  ArrowLeft,
  LogOut,
  Menu,
  Package,
  Layers,
  Undo2,
  X,
  UserSearch,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import NotificationBell from "@/components/notifications/NotificationBell";
import { FEATURES } from "@/lib/features";

const allNavItems = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    href: "/admin/profile",
    label: "My Profile",
    icon: User,
  },
  {
    href: "/admin/users",
    label: "Users",
    icon: Users,
  },
  {
    href: "/admin/customers",
    label: "Customers",
    icon: UserSearch,
    flag: "customerOnboarding",
  },
  { href: "/admin/packages",
    label: "Packages",
    icon: Package },
  {
    href: "/admin/trainers",
    label: "Trainers",
    icon: Dumbbell,
  },
  { href: "/admin/gyms", label: "Gyms", icon: Building2, flag: "gyms" },
  {
    href: "/admin/applications",
    label: "Applications",
    icon: ClipboardList,
  },
  {
    href: "/admin/compliance",
    label: "Compliance",
    icon: ShieldCheck,
    flag: "trainerVerification",
  },
  {
    href: "/admin/payouts",
    label: "Payouts",
    icon: CreditCard,
  },
  {
    href: "/admin/listing-requests",
    label: "Listing Requests",
    icon: ClipboardCheck,
  },
  {
    href: "/admin/videos",
    label: "Videos",
    icon: Video,
  },
  {
    href: "/admin/bookings",
    label: "Bookings",
    icon: Calendar,
  },
  {
    href: "/admin/enrollments",
    label: "Customer Packages",
    icon: Layers,
  },
  {
    href: "/admin/payments",
    label: "Payments",
    icon: CreditCard,
  },
  {
    href: "/admin/refunds",
    label: "Refunds",
    icon: Undo2,
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: Settings,
  },
];

const navItems = allNavItems.filter((item) => !item.flag || FEATURES[item.flag]);

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState(null);
  const pendingHref =
    pendingNav && pendingNav.fromPath === pathname ? pendingNav.href : null;

  const handleLogout = async () => {
    setSidebarOpen(false);

    await signOut({
      callbackUrl: "/",
    });
  };

  return (
    <div className="min-h-screen bg-white flex">
      {/* =====================================================
          MOBILE OVERLAY
          Stops above the fixed BottomNav (bottom-16, matching its
          own md: breakpoint) and sits below it in z-index, so the
          tab bar stays visible and tappable while this is open.
      ====================================================== */}

      {sidebarOpen && (
        <div
          className="fixed inset-x-0 top-0 bottom-16 z-30 bg-black/50 md:bottom-0 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* =====================================================
          SIDEBAR
      ====================================================== */}

      <aside
        className={`fixed lg:sticky top-0 bottom-16 md:bottom-0 lg:h-screen left-0 w-64 bg-white border-r border-gray-200 flex flex-col z-40 transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* =================================================
            SIDEBAR HEADER
        ================================================== */}

        <div className="h-18 flex items-center justify-between px-6 border-b border-gray-100">
          <Link href="/" className="text-xl font-extrabold text-[#86bb27]">
            KP <span className="text-black">WELLORA</span>
          </Link>

          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-gray-500 hover:text-black transition-colors"
          >
            <X size={22} />
          </button>
        </div>

        {/* =================================================
            NAVIGATION
        ================================================== */}

        <nav className="flex-1 overflow-y-auto px-4 py-6 flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname?.startsWith(`${item.href}/`);
            const isPending = pendingHref === item.href && !isActive;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.href === "/admin/dashboard" ? undefined : false}
                onClick={() => {
                  setSidebarOpen(false);
                  if (!isActive) {
                    setPendingNav({ href: item.href, fromPath: pathname });
                  }
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#86bb27] text-white"
                    : isPending
                    ? "bg-[#86bb27]/15 text-[#6a941e]"
                    : "text-gray-600 hover:bg-[#86bb27]/10 hover:text-[#86bb27]"
                }`}
              >
                <Icon size={18} />
                <span className="flex-1">{item.label}</span>
                {isPending && <Loader2 size={14} className="animate-spin shrink-0" />}
              </Link>
            );
          })}
        </nav>

        {/* =================================================
            BACK TO WEBSITE (desktop) / LOGOUT (mobile)
        ================================================== */}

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

      {/* =====================================================
          MAIN CONTENT AREA
      ====================================================== */}

      <div className="flex-1 min-w-0">
        {/* =================================================
            MOBILE TOP BAR
        ================================================== */}

        {/* The bell stays at the top right while you scroll and takes no space of its own. */}
        <div className="sticky top-0 z-30 h-0">
          <div className="absolute right-3 top-3 lg:right-5 lg:top-2">
            <NotificationBell />
          </div>
        </div>

        {/* Menu bar for phones and tablets only */}
        <div className="lg:hidden sticky top-0 z-20 h-16 bg-white border-b border-gray-200 flex items-center px-4">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-gray-700 hover:text-black transition-colors"
          >
            <Menu size={24} />
          </button>

          <span className="ml-4 font-semibold text-black">Admin Dashboard</span>
        </div>

        {/* =================================================
            PAGE CONTENT
        ================================================== */}

        <main className="p-6 md:p-8 lg:pt-12">{children}</main>
      </div>
    </div>
  );
}
