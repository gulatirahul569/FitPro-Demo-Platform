import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  ShieldCheck,
  Twitter,
} from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: "Contact Us",
  description:
    "Get in touch with our team for demo bookings, support, partnerships, or privacy requests. We respond as soon as possible.",
  alternates: { canonical: "/contact" },
};

// ====== IMAGES (replace these links with your own) ======
const BANNER_IMAGE =
  "https://images.pexels.com/photos/13451904/pexels-photo-13451904.jpeg";
const PROMO_IMAGE =
  "https://images.pexels.com/photos/34100808/pexels-photo-34100808.jpeg";

const EMAIL = "support@kpwellora.com";
const COMPANY = "KP WELLORA Fitness Pvt. Ltd.";
const ADDRESS = {
  street: "example",
  city: "panchkula",
  region: "Haryana",
  country: "India",
};

// ====== SOCIAL LINKS (add your real links; empty ones are hidden) ======
const SOCIALS = [
  { label: "Facebook", href: "", Icon: Facebook },
  { label: "Instagram", href: "", Icon: Instagram },
  { label: "Twitter", href: "", Icon: Twitter },
].filter((item) => item.href);

// Each topic opens an email to you with this subject already filled in
const topics = [
  {
    title: "Demo bookings",
    description: "Demo requests, rescheduling, or the booking fee.",
    email: EMAIL,
    subject: "Demo booking enquiry",
  },
  {
    title: "General support",
    description: "Your account, training sessions, or a problem.",
    email: EMAIL,
    subject: "Support request",
  },
  {
    title: "Partnerships",
    description: "Collaborations, sponsorships, media, or business.",
    email: EMAIL,
    subject: "Partnership enquiry",
  },
  {
    title: "Privacy and data requests",
    description: "Access, correct, or delete your data.",
    email: EMAIL,
    subject: "Privacy request",
  },
];

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Packages", href: "/packages" },
  { label: "Trainers", href: "/trainers" },
  { label: "Book a Demo", href: "/book-demo" },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: `Contact ${BRAND.name}`,
  mainEntity: {
    "@type": "Organization",
    name: COMPANY,
    email: EMAIL,
    address: {
      "@type": "PostalAddress",
      streetAddress: ADDRESS.street,
      addressLocality: ADDRESS.city,
      addressRegion: ADDRESS.region,
      addressCountry: "IN",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: EMAIL,
      availableLanguage: ["English", "Hindi"],
    },
  },
};

function mailto(email, subject) {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

function IconCircle({ children }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wellness/10 text-wellness">
      {children}
    </span>
  );
}

function SocialIcons({ dark = false }) {
  if (SOCIALS.length === 0) return null;

  return (
    <div className="flex gap-2">
      {SOCIALS.map(({ label, href, Icon }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 hover:-translate-y-0.5 hover:border-wellness hover:bg-wellness hover:text-white ${
            dark
              ? "border-white/25 text-white/80"
              : "border-border bg-surface text-ink/70"
          }`}
        >
          <Icon size={16} />
        </a>
      ))}
    </div>
  );
}

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-surface text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ================= PAGE BANNER ================= */}
      <section className="relative isolate overflow-hidden border-b border-border bg-ink">
        <Image
          src={BANNER_IMAGE}
          alt="Our team ready to help"
          fill
          priority
          sizes="100vw"
          quality={70}
          className="-z-20 object-cover object-center"
        />

        <div className="absolute inset-0 -z-10 bg-black/60" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/50 via-black/30 to-black/60" />

        {/* Big faded outline text behind the heading */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 select-none whitespace-nowrap text-center text-[12vw] font-black uppercase leading-none tracking-tight text-transparent [-webkit-text-stroke:1.5px_rgba(255,255,255,0.14)] md:text-[8rem]"
        >
          Get in touch
        </span>

        <div className="relative z-10 mx-auto max-w-full px-6 pb-14 pt-32 text-center md:px-12 md:pb-20 md:pt-44">
          <h1 className="text-4xl font-black uppercase leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
            Contact Us
          </h1>

          <nav
            aria-label="Breadcrumb"
            className="mt-4 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.15em]"
          >
            <Link
              href="/"
              className="text-wellnessLight transition-colors hover:text-white"
            >
              Home
            </Link>
            <span className="text-white/50">&gt;</span>
            <span className="text-white">Contact</span>
          </nav>
        </div>
      </section>

      {/* ================= INFO + EMAIL CARD ================= */}
      <section className="bg-surface-muted">
        <div className="mx-auto max-w-full px-6 py-12 md:px-12 md:py-20">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-16">
            {/* ===== Left: info ===== */}
            <Reveal>
              <div>
                <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellness">
                  Get in touch
                </p>

                <h2 className="text-3xl font-black uppercase leading-tight text-ink sm:text-4xl md:text-5xl">
                  Don&apos;t hesitate to
                  <span className="block text-wellness">ask a question</span>
                </h2>

                <p className="mt-5 max-w-xl text-sm leading-7 text-ink-muted sm:text-base">
                  Have a question or feedback? Choose the topic that fits best
                  and send us an email. We will respond as soon as possible.
                </p>

                <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">
                  <div>
                    <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellness">
                      Our office
                    </p>

                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <IconCircle>
                          <MapPin size={17} />
                        </IconCircle>

                        <address className="pt-0.5 text-sm not-italic leading-6 text-ink-muted">
                          {COMPANY}
                          <br />
                          {ADDRESS.street}, {ADDRESS.city}
                          <br />
                          {ADDRESS.region}, {ADDRESS.country}
                        </address>
                      </div>

                      <div className="flex items-center gap-3">
                        <IconCircle>
                          <Mail size={17} />
                        </IconCircle>

                        <a
                          href={`mailto:${EMAIL}`}
                          className="break-all text-sm text-ink-muted underline-offset-4 transition-colors hover:text-wellness hover:underline"
                        >
                          {EMAIL}
                        </a>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellness">
                      Response time
                    </p>

                    <div className="flex items-start gap-3">
                      <IconCircle>
                        <Clock size={17} />
                      </IconCircle>

                      <p className="pt-0.5 text-sm leading-6 text-ink-muted">
                        We aim to reply within 2 business days. Privacy and
                        data requests are acknowledged within 48 hours.
                      </p>
                    </div>
                  </div>
                </div>

                {SOCIALS.length > 0 && (
                  <div className="mt-8">
                    <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellness">
                      Follow our social media
                    </p>

                    <SocialIcons />
                  </div>
                )}

                <div className="mt-8 flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
                  <ShieldCheck
                    size={18}
                    className="mt-0.5 shrink-0 text-wellness"
                  />

                  <p className="text-xs leading-5 text-ink-muted sm:text-sm">
                    For partnership queries, mention your use case in the
                    subject line. Please do not send sensitive personal or
                    health information by email.
                  </p>
                </div>
              </div>
            </Reveal>

            {/* ===== Right: email card ===== */}
            <Reveal delay={120}>
              <div
                className="relative overflow-hidden rounded-3xl bg-ink p-7 text-white shadow-xl shadow-slate-900/15 sm:p-9"
                style={{
                  backgroundImage:
                    "radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-wellnessLight">
                  Email us
                </p>

                <h3 className="text-2xl font-black leading-tight sm:text-3xl">
                  Send us an email
                </h3>

                <p className="mt-3 text-sm leading-6 text-white/70">
                  Tap a button to open your email app. We will get back to you
                  at the address you send from.
                </p>

                <p className="mt-5 break-all text-sm font-semibold text-wellnessLight">
                  {EMAIL}
                </p>

                <a
                  href={`mailto:${EMAIL}`}
                  className="mt-5 inline-flex items-center justify-center rounded-xl bg-wellness px-7 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-wellness-dark"
                >
                  <Mail size={16} className="mr-2" />
                  Email Support
                  <ArrowUpRight size={16} className="ml-2" />
                </a>

                <div className="mt-7 border-t border-white/15 pt-6">
                  <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-white/60">
                    Or choose a topic
                  </p>

                  <div className="space-y-3">
                    {topics.map((topic) => (
                      <a
                        key={topic.title}
                        href={mailto(topic.email, topic.subject)}
                        className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 transition-all duration-300 hover:border-wellness hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-wellness"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-wellnessLight transition-colors duration-300 group-hover:bg-wellness group-hover:text-white">
                          <Mail size={17} />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-white">
                            {topic.title}
                          </span>
                          <span className="mt-0.5 block text-xs leading-5 text-white/60">
                            {topic.description}
                          </span>
                        </span>

                        <ArrowRight
                          size={16}
                          className="shrink-0 text-white/50 transition-all duration-300 group-hover:translate-x-1 group-hover:text-white"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* ================= BOTTOM BAND ================= */}
          <Reveal delay={100}>
            <div className="mt-14 grid grid-cols-1 overflow-hidden rounded-3xl bg-ink text-white shadow-xl shadow-slate-900/15 md:mt-20 lg:grid-cols-[320px_1fr]">
              {/* Promo image */}
              <div className="group relative isolate min-h-[260px] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={PROMO_IMAGE}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />

                <div className="absolute inset-x-0 bottom-0 p-6">
                  <p className="text-xl font-black uppercase leading-tight">
                    Want to try a
                    <span className="block text-wellnessLight">
                      session first?
                    </span>
                  </p>

                  <Link
                    href="/book-demo"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-wellness px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-wellness-dark"
                  >
                    Book a Demo
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>

              {/* Columns */}
              <div className="grid grid-cols-1 gap-8 p-7 sm:grid-cols-2 md:p-10 xl:grid-cols-3">
                <div>
                  <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellnessLight">
                    Get in touch
                  </p>

                  <ul className="space-y-3 text-sm text-white/75">
                    <li className="flex items-start gap-2.5">
                      <MapPin
                        size={16}
                        className="mt-0.5 shrink-0 text-wellnessLight"
                      />
                      <span>
                        {ADDRESS.street}, {ADDRESS.city}, {ADDRESS.region},{" "}
                        {ADDRESS.country}
                      </span>
                    </li>

                    <li className="flex items-start gap-2.5">
                      <Mail
                        size={16}
                        className="mt-0.5 shrink-0 text-wellnessLight"
                      />
                      <a
                        href={`mailto:${EMAIL}`}
                        className="break-all transition-colors hover:text-white"
                      >
                        {EMAIL}
                      </a>
                    </li>
                  </ul>

                  {SOCIALS.length > 0 && (
                    <div className="mt-5">
                      <SocialIcons dark />
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellnessLight">
                    Information
                  </p>

                  <ul className="space-y-3 text-sm text-white/75">
                    {quickLinks.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="inline-flex items-center gap-2 transition-colors hover:text-white"
                        >
                          <ArrowRight
                            size={13}
                            className="text-wellnessLight"
                          />
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="sm:col-span-2 xl:col-span-1">
                  <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellnessLight">
                    Response time
                  </p>

                  <p className="text-sm leading-6 text-white/75">
                    We aim to reply within 2 business days. Privacy and data
                    requests are acknowledged within 48 hours.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  );
}