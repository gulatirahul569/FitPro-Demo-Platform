"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import BottomNav from "@/components/layout/Bottomnav";
import ScrollToTop from "@/components/ui/ScrollToTop";

// Pages that should render without navbar, footer and bottom nav
const BARE_ROUTES = ["/login", "/register", "/set-password", "/coming-soon"];

export default function Chrome({ children }) {
  const pathname = usePathname();

  if (BARE_ROUTES.includes(pathname) || pathname.startsWith("/onboarding")) {
    return <div className="bg-surface">{children}</div>;
  }

  // On mobile (< md) app routes, the dedicated Titanium Grey Glass Mobile App renders full-screen
  // without the desktop footer or legacy web bottom nav. Desktop/tablet (>= md) stay untouched.
  const isMobileAppRoute =
    pathname === "/" ||
    pathname === "/trainers" ||
    pathname === "/packages" ||
    pathname === "/videos" ||
    pathname === "/book-demo";

  const isDashboardRoute =
    pathname.startsWith("/user/") ||
    pathname.startsWith("/trainer/") ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/sales/") ||
    pathname.startsWith("/gym-owner/");

  return (
    <>
      <Navbar />

      {/* pb-16 keeps content clear of the fixed mobile BottomNav */}
      <div
        className={
          isMobileAppRoute
            ? "bg-[#090A0C] pb-0 md:bg-surface md:pb-0"
            : isDashboardRoute
              ? "bg-[#090A0C] pb-16 md:bg-surface md:pb-0"
              : "bg-surface pb-16 md:pb-0"
        }
      >
        {children}
        <div className={isMobileAppRoute ? "hidden md:block" : undefined}>
          <ScrollToTop />
          <Footer />
        </div>
      </div>

      {!isMobileAppRoute && <BottomNav />}
    </>
  );
}
