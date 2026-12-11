"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  User,
  Calendar,
  BookOpen,
  Settings,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
  PlayCircle,
  Building2,
  ChevronDown,
  Briefcase,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { FEATURES } from "@/lib/features";

const allLinks = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/packages", label: "Packages" },
  { href: "/bmi-calculator", label: "BMI Calculator" },
  { href: "/trainers", label: "Trainers", flag: "publicTrainerDirectory" },
  { href: "/videos", label: "Videos", flag: "publicVideoLibrary" },
  { href: "/gyms", label: "Gyms", flag: "gyms" },
];

const navLinks = allLinks.filter(
  (link) => !link.flag || FEATURES[link.flag]
);

export default function Navbar() {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  const [profileMenu, setProfileMenu] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const isLoggedIn = status === "authenticated";
  const user = session?.user;
  const firstName = user?.name?.split(" ")[0];
  const role = user?.role;

  const isNormalUser = role === "user";
  const isTrainer = role === "trainer";
  const isAdmin = role === "admin";
  const isGymOwner = role === "gym-owner";
  const isSales = role === "sales";

  const isDashboard =
    pathname.startsWith("/user/") ||
    pathname.startsWith("/trainer/") ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/sales/") ||
    pathname.startsWith("/gym-owner/") ||
    pathname.startsWith("/trainers/") ||
    pathname.startsWith("/videos/") ||
    pathname.startsWith("/gyms");

  const showBecomeTrainer =
    FEATURES.becomeTrainer && (!isLoggedIn || isNormalUser);

  const showBookDemo = !isLoggedIn || isNormalUser;

  // Transparent at the top on public pages.
  // Dark background appears after scrolling.
  // Dashboard pages remain white.
  const isTransparent = !isDashboard && !isScrolled;
  const isScrolledStyle = !isDashboard && isScrolled;

  // Public pages use /logo.png, dashboard pages use /logoadmin.png.
  // To use logoadmin.png only for admin pages, replace isDashboard with:
  // pathname.startsWith("/admin/")
  const logoSrc = isDashboard ? "/logo1.webp" : "/logo1.webp";

  const handleLogout = async () => {
    setProfileMenu(false);

    await signOut({
      callbackUrl: "/",
    });
  };

  const closeMenu = () => setProfileMenu(false);

  const bookDemoButton = (
    <Link
      href="/book-demo"
      className="whitespace-nowrap rounded-full bg-[#86bb27] px-3.5 py-2 text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#75a522] hover:shadow-lg lg:px-5 lg:py-2.5 lg:text-base xl:text-lg"
    >
      Book a Demo
    </Link>
  );

  return (
    <header
      className={`z-50 hidden transition-all duration-300 md:block ${
        isDashboard
          ? "relative border-b border-border bg-white"
          : `fixed inset-x-0 top-0 w-full ${
              isTransparent
                ? "border-b border-transparent bg-transparent"
                : isScrolledStyle
                  ? "border-b border-white/10 bg-[#1a1a1a] shadow-sm"
                  : "border-b border-border bg-white/95 shadow-sm backdrop-blur-xl"
            }`
      }`}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-full items-center justify-between gap-3 px-4 lg:gap-6 lg:px-8 xl:px-12">
        {/* Logo */}
        <Link href="/" className="group flex shrink-0 items-center">
          <Image
            src={logoSrc}
            alt={`${BRAND.nameParts[0]}${BRAND.nameParts[1]} logo`}
            width={400}
            height={96}
            priority
            unoptimized
            className="h-14 w-auto shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-105 lg:h-16"
          />
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-3.5 md:flex lg:gap-6 xl:gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`group relative whitespace-nowrap text-sm font-medium transition-colors duration-300 lg:text-base xl:text-lg ${
                isDashboard
                  ? "text-gray-700 hover:text-black"
                  : "text-white/90 hover:text-white"
              }`}
            >
              {link.label}

              <span
                className={`absolute -bottom-1 left-0 h-[1.5px] w-0 transition-all duration-300 ease-out group-hover:w-full ${
                  isDashboard ? "bg-black" : "bg-white"
                }`}
              />
            </Link>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="hidden shrink-0 items-center gap-2.5 md:flex lg:gap-3">
          {!isLoggedIn && (
            <>
              <Link
                href="/login"
                className={`whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5 lg:px-5 lg:py-2.5 lg:text-base xl:text-lg ${
                  isDashboard
                    ? "border-wellness text-[#46670f] hover:bg-wellness hover:text-white"
                    : "border-white/50 text-white hover:bg-white hover:text-ink"
                }`}
              >
                Login
              </Link>

              {bookDemoButton}
            </>
          )}

          {isLoggedIn && (
            <div className="flex items-center gap-3">
              {showBookDemo && bookDemoButton}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenu((current) => !current)}
                  className={`flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 transition-colors duration-300 ${
                    isDashboard
                      ? "border border-gray-200 hover:border-gray-300"
                      : "border border-white/30 bg-white/5 hover:border-white/50"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                      isDashboard
                        ? "bg-wellness text-white"
                        : "bg-wellness text-white"
                    }`}
                  >
                    {firstName?.charAt(0)?.toUpperCase()}
                  </div>

                  <span
                    className={`text-sm font-medium ${
                      isDashboard ? "text-black" : "text-white"
                    }`}
                  >
                    {firstName}
                  </span>

                  <ChevronDown
                    size={16}
                    className={`transition-transform duration-200 ${
                      profileMenu ? "rotate-180" : ""
                    } ${isDashboard ? "text-gray-500" : "text-white/80"}`}
                  />
                </button>

                {profileMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={closeMenu}
                    />

                    <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
                      <div className="border-b border-gray-100 px-4 py-4">
                        <p className="truncate font-semibold text-black">
                          {user?.name}
                        </p>

                        <p className="truncate text-sm text-gray-500">
                          {user?.email}
                        </p>

                        {role && (
                          <p className="mt-1 text-xs capitalize text-gray-400">
                            {role}
                          </p>
                        )}
                      </div>

                      <div className="py-2">
                        {isNormalUser && (
                          <>
                            <ProfileMenuItem href="/user/profile" icon={User} label="My Profile" onClick={closeMenu} />
                            {FEATURES.directBooking && (
                              <>
                                <ProfileMenuItem href="/user/bookings" icon={Calendar} label="My Bookings" onClick={closeMenu} />
                                <ProfileMenuItem href="/user/training" icon={BookOpen} label="My Training" onClick={closeMenu} />
                              </>
                            )}
                            <ProfileMenuItem href="/user/videos" icon={PlayCircle} label="Session Videos" onClick={closeMenu} />
                            <ProfileMenuItem href="/user/settings" icon={Settings} label="Settings" onClick={closeMenu} />
                          </>
                        )}

                        {isTrainer && (
                          <>
                            <ProfileMenuItem href="/trainer/profile" icon={User} label="My Profile" onClick={closeMenu} />
                            <ProfileMenuItem href="/trainer/dashboard" icon={LayoutDashboard} label="Trainer Dashboard" onClick={closeMenu} />
                            <ProfileMenuItem href="/trainer/settings" icon={Settings} label="Settings" onClick={closeMenu} />
                          </>
                        )}

                        {isSales && (
                          <ProfileMenuItem href="/sales/dashboard" icon={Briefcase} label="Sales Dashboard" onClick={closeMenu} />
                        )}

                        {FEATURES.gyms && isGymOwner && (
                          <>
                            <ProfileMenuItem href="/gym-owner/dashboard" icon={Building2} label="Gym Owner Dashboard" onClick={closeMenu} />
                            <ProfileMenuItem href="/gym-owner/profile" icon={Building2} label="Gym Profile" onClick={closeMenu} />
                            <ProfileMenuItem href="/gym-owner/trainers" icon={Calendar} label="Trainer Requests" onClick={closeMenu} />
                            <ProfileMenuItem href="/gym-owner/settings" icon={Settings} label="Settings" onClick={closeMenu} />
                          </>
                        )}

                        {isAdmin && (
                          <>
                            <ProfileMenuItem href="/admin/profile" icon={User} label="My Profile" onClick={closeMenu} />
                            <ProfileMenuItem href="/admin/dashboard" icon={ShieldCheck} label="Admin Dashboard" onClick={closeMenu} />
                            <ProfileMenuItem href="/admin/settings" icon={Settings} label="Settings" onClick={closeMenu} />
                          </>
                        )}
                      </div>

                      <div className="border-t border-gray-100 py-2">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                        >
                          <LogOut size={17} />
                          Logout
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function ProfileMenuItem({ href, icon: Icon, label, onClick }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-black"
    >
      <Icon size={17} />
      {label}
    </Link>
  );
}