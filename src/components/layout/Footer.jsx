"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import { BRAND } from "@/lib/brand";
import { FEATURES } from "@/lib/features";

function InstagramIcon({ size = 24, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function YoutubeIcon({ size = 24, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.7 31.7 0 0 0 0 12a31.7 31.7 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.7 31.7 0 0 0 24 12a31.7 31.7 0 0 0-.5-5.8zM9.6 15.6V8.4L15.8 12z" />
    </svg>
  );
}

function FacebookIcon({ size = 24, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z" />
    </svg>
  );
}

function LinkedinIcon({ size = 24, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

function PinterestIcon({ size = 24, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path d="M12 2a10 10 0 0 0-3.64 19.31c-.09-.78-.17-1.98.04-2.83.19-.81 1.24-5.26 1.24-5.26s-.32-.63-.32-1.57c0-1.47.85-2.57 1.91-2.57.9 0 1.34.68 1.34 1.49 0 .91-.58 2.27-.88 3.53-.25 1.05.53 1.91 1.56 1.91 1.88 0 3.32-1.98 3.32-4.84 0-2.53-1.82-4.3-4.41-4.3-3.01 0-4.77 2.26-4.77 4.59 0 .91.35 1.88.79 2.41.09.1.1.2.07.3-.08.33-.26 1.05-.3 1.2-.05.19-.15.23-.35.14-1.31-.61-2.13-2.52-2.13-4.06 0-3.3 2.4-6.33 6.92-6.33 3.63 0 6.46 2.59 6.46 6.05 0 3.61-2.28 6.51-5.44 6.51-1.06 0-2.06-.55-2.4-1.2l-.65 2.49c-.24.91-.88 2.06-1.31 2.75A10 10 0 1 0 12 2z" />
    </svg>
  );
}

const allExploreLinks = [
  { href: "/packages", label: "Packages" },
  { href: "/book-demo", label: "Book a Demo" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/trainers", label: "Find Trainers", flag: "publicTrainerDirectory" },
  { href: "/videos", label: "Fitness Videos", flag: "publicVideoLibrary" },
  { href: "/gyms", label: "Partner Gyms", flag: "gyms" },
];

const exploreLinks = allExploreLinks.filter(
  (link) => !link.flag || FEATURES[link.flag]
);

const companyLinks = [
  { href: "/about", label: `About ${BRAND.name}` },
  { href: "/contact", label: "Contact Us" },
  { href: "/faq", label: "FAQs" },
];

const legalLinks = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms" },
  { href: "/cookies", label: "Cookies" },
];

const socialLinks = [
  {
    icon: InstagramIcon,
    label: "Instagram",
    href: "https://www.instagram.com/kp_wellora/",
  },
  {
    icon: YoutubeIcon,
    label: "YouTube",
    href: "https://www.youtube.com/@KPWellora",
  },
  {
    icon: FacebookIcon,
    label: "Facebook",
    href: "https://www.facebook.com/kpwellora/",
  },
  {
    icon: LinkedinIcon,
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/kp-wellora",
  },
  {
    icon: PinterestIcon,
    label: "Pinterest",
    href: "https://www.pinterest.com/kpwellora",
  },
];

export default function Footer() {
  return (
    <footer className="overflow-hidden bg-ink text-white">
      <Reveal>
        <div className="mx-auto grid max-w-full grid-cols-2 gap-x-6 gap-y-10 px-6 py-14 sm:gap-x-10 md:grid-cols-[1.5fr_1fr_1fr_1fr] md:gap-10 md:px-12 md:py-16">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="mb-5 flex w-fit items-center gap-2.5"
            >
              <Image
                src="/logo1.webp"
                alt="KP WELLORA"
                width={168}
                height={56}
                unoptimized
                className="h-14 w-auto"
              />
            </Link>

            <p className="max-w-sm text-sm leading-6 text-white/60">
              Personalized home fitness coaching with a trainer matched to your
              goals and location. Book a demo and see the difference.
            </p>

            <Link
              href="/book-demo"
              className="group mt-6 inline-flex items-center gap-2 rounded-full bg-wellness px-5 py-2.5 text-sm font-semibold text-white transition-all duration-300 hover:bg-wellness-dark hover:shadow-lg"
            >
              Book a Demo
              <ArrowUpRight
                size={16}
                className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1"
              />
            </Link>
          </div>

          {/* Explore */}
          <div className="border-t border-white/10 pt-7 md:border-0 md:pt-0">
            <h3 className="mb-5 text-sm font-bold text-white">Explore</h3>

            <nav className="flex flex-col gap-3 text-sm text-white/60">
              {exploreLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="w-fit transition-colors duration-200 hover:text-wellness"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Company */}
          <div className="border-t border-white/10 pt-7 md:border-0 md:pt-0">
            <h3 className="mb-5 text-sm font-bold text-white">Company</h3>

            <nav className="flex flex-col gap-3 text-sm text-white/60">
              {companyLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="w-fit transition-colors duration-200 hover:text-wellness"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Social */}
          <div className="col-span-2 border-t border-white/10 pt-7 md:col-span-1 md:border-0 md:pt-0">
            <h3 className="mb-5 text-sm font-bold text-white">Follow us</h3>

            <p className="mb-5 max-w-xs text-sm leading-6 text-white/60">
              Follow {BRAND.name} for training motivation, workout tips, and
              fitness updates.
            </p>

            <div className="flex flex-wrap gap-3">
              {socialLinks.map((social) => {
                const Icon = social.icon;

                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Follow ${BRAND.name} on ${social.label}`}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white/70 transition-all duration-300 hover:-translate-y-1 hover:border-wellness hover:bg-wellness hover:text-white"
                  >
                    <Icon size={17} />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </Reveal>

      {/* Bottom footer */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-full flex-col items-center gap-4 px-6 py-6 text-sm text-white/70 md:flex-row md:justify-between md:px-12">
          <p className="text-center">
            © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
          </p>

          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors duration-200 hover:text-wellness"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
