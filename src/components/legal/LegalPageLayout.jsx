import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { DriftBlobs, OrbitRing } from "@/components/ui/Decor";
import { BRAND } from "@/lib/brand";

function ContentBlock({ block }) {
  if (typeof block === "string") {
    return <p className="mt-3 text-sm leading-7 text-ink-muted">{block}</p>;
  }

  return (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-ink-muted">
      {block.list.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function LegalPageLayout({
  title,
  accentWord,
  subtitle,
  lastUpdated,
  heroImage = "/images/pexels-3184291.webp",
  heroAlt = "KP WELLORA legal and privacy commitment",
  sections = [],
  currentHref,
  childrenAfterSection = {},
}) {
  const slugId = (text, idx) =>
    `section-${idx + 1}-${text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")}`;

  const legalLinks = [
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms of Service" },
    { href: "/cookies", label: "Cookie Policy" },
    { href: "/faq", label: "FAQs" },
  ];

  return (
    <main className="min-h-screen bg-surface-muted text-ink">
      {/* ================= HERO BANNER ================= */}
      <section className="relative isolate overflow-hidden border-b border-border bg-ink">
        <Image
          src={heroImage}
          alt={heroAlt}
          fill
          priority
          sizes="100vw"
          quality={80}
          className="-z-20 object-cover object-center"
        />

        <div className="absolute inset-0 -z-10 bg-black/70" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/60 via-black/45 to-black/80" />

        <DriftBlobs className="opacity-20" />
        <OrbitRing className="-right-24 top-12 opacity-20 sm:right-0 md:top-16" />

        <div className="relative z-10 mx-auto max-w-full px-6 pb-14 pt-32 md:px-12 md:pb-20 md:pt-40">
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em]"
          >
            <Link
              href="/"
              className="text-wellness-light transition-colors hover:text-white"
            >
              Home
            </Link>
            <span className="text-white/40">&gt;</span>
            <span className="text-white/90">{title}</span>
          </nav>

          <h1 className="max-w-3xl text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
            {accentWord ? (
              <>
                {title.replace(accentWord, "").trim()}{" "}
                <span className="text-wellness-light">{accentWord}</span>
              </>
            ) : (
              title
            )}
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/80 sm:text-base">
            {subtitle}
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm">
            <ShieldCheck size={14} className="text-wellness-light" />
            <span>Last updated: {lastUpdated}</span>
          </div>
        </div>
      </section>

      {/* ================= DOCUMENT BODY ================= */}
      <div className="mx-auto max-w-full px-6 py-12 md:px-12 md:py-16">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[280px_1fr] lg:gap-12">
          {/* Sidebar Table of Contents */}
          <aside className="rounded-3xl border border-border bg-surface p-5 shadow-sm lg:sticky lg:top-28">
            <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-wellness">
              On This Page
            </p>
            <nav aria-label="Document sections" className="mt-3 space-y-1.5">
              {sections.map((section, idx) => (
                <a
                  key={section.title}
                  href={`#${slugId(section.title, idx)}`}
                  className="block rounded-xl px-3 py-2 text-xs font-semibold text-ink-muted transition hover:bg-surface-muted hover:text-ink"
                >
                  {section.title}
                </a>
              ))}
            </nav>

            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs font-bold text-ink">Need help?</p>
              <p className="mt-1 text-xs leading-5 text-ink-muted">
                Reach our team at{" "}
                <a
                  href={`mailto:${BRAND.supportEmail}`}
                  className="font-semibold text-wellness underline-offset-2 hover:underline"
                >
                  {BRAND.supportEmail}
                </a>
                .
              </p>
            </div>
          </aside>

          {/* Main Clauses */}
          <div className="space-y-5">
            {sections.map((section, idx) => {
              const id = slugId(section.title, idx);
              return (
                <section
                  key={section.title}
                  id={id}
                  className="scroll-mt-28 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8"
                >
                  <h2 className="text-base font-extrabold text-ink sm:text-lg">
                    {section.title}
                  </h2>

                  {section.content.map((block, i) => (
                    <ContentBlock key={i} block={block} />
                  ))}

                  {childrenAfterSection[section.title] || null}
                </section>
              );
            })}

            {/* Support Banner + Legal Navigation */}
            <div className="mt-8 flex flex-col items-center justify-between gap-5 rounded-3xl border border-border bg-ink p-7 text-center text-white shadow-sm sm:flex-row sm:text-left">
              <div>
                <h2 className="text-base font-extrabold text-white">
                  Questions about your data or terms?
                </h2>
                <p className="mt-1 text-sm text-white/75">
                  Contact us at {BRAND.supportEmail} or visit our Support page.
                </p>
              </div>
              <Link
                href="/contact"
                className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-wellness px-6 py-3 text-sm font-semibold text-white transition hover:bg-wellness-dark sm:w-auto"
              >
                Contact Us
                <ArrowRight size={16} />
              </Link>
            </div>

            <nav
              aria-label="Legal pages"
              className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-sm font-semibold text-ink-muted"
            >
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                {legalLinks
                  .filter((item) => item.href !== currentHref)
                  .map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="transition hover:text-ink"
                    >
                      {item.label}
                    </Link>
                  ))}
              </div>

              <Link href="/" className="text-ink transition hover:text-wellness">
                ← Back to home
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </main>
  );
}
