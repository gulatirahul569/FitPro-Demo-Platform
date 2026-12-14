import Link from "next/link";
import Image from "next/image";
import { ArrowRight, MessageSquare } from "lucide-react";
import FaqExplorer from "@/components/faq/FaqExplorer";
import { DriftBlobs, OrbitRing } from "@/components/ui/Decor";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers about booking an in-home fitness demo, next-day trainer assignment, packages, Razorpay payments, Aadhaar offline e-KYC onboarding, trainer trials, and refunds.",
  alternates: { canonical: "/faq" },
};

const HERO_IMAGE = "/images/pexels-280221.webp";

// Plain text answers feed both the UI accordion and JSON-LD structured data.
const groups = [
  {
    id: "getting-started",
    title: "About KP WELLORA",
    items: [
      {
        q: `What is ${BRAND.name}?`,
        a: `${BRAND.name} connects you with certified personal fitness and yoga trainers for personalized 1-on-1 coaching at your home. You share your fitness goals, address or PIN code, and preferred time slots, and our coordination team matches you with an available coach.`,
      },
      {
        q: "What is the difference between Demo Packages and Main Packages?",
        a: "Demo Packages are single-session trials designed to let you experience our coaching style before committing. Main Packages are full multi-session coaching programs (such as 8-session plans) that include personalized workout plans, diet guidance, and trainer-matching support.",
      },
      {
        q: "Do I need an account before booking a demo?",
        a: "No. Anyone can choose a package and submit a request on the Book a Demo page without creating an account first. Once enrolled or signed in, your customer dashboard lets you track your plan and unlock full trainer workout videos.",
      },
      {
        q: "What free resources are available on the website?",
        a: "You can browse certified trainers in the Trainers directory, watch free preview workouts in the Video Library, and check health metrics anytime with our interactive BMI Calculator.",
      },
    ],
  },
  {
    id: "booking-scheduling",
    title: "Booking & Scheduling",
    items: [
      {
        q: "Why must bookings start from tomorrow (next day) instead of today?",
        a: "Every booking is personally reviewed by our coordination team to verify certified trainer availability near your PIN code and confirm an exact home visit. Requiring at least one day of advance notice ensures we have enough time to match and assign a trainer smoothly.",
      },
      {
        q: "How do the three preferred date and time slots work?",
        a: "On the Book a Demo page, your first preferred date and time choice is required, and you can add up to two additional choices on different days. Our team checks trainer availability against your preferences and confirms the final slot with you.",
      },
      {
        q: "What if my fitness goal is not listed in the dropdown?",
        a: "Select Other under What is your fitness goal? on the Book a Demo form, and a text field will appear where you can describe your exact goal (for example marathon prep, posture correction, or recovery). Our team and trainer will see your exact note.",
      },
      {
        q: "Can I submit a request using an international phone number?",
        a: "Yes. You can pick your country code on the booking form. Please note that demo slots and trainer visits are scheduled in India Standard Time (IST) for serviceable home-training areas.",
      },
    ],
  },
  {
    id: "payments-trials-refunds",
    title: "Payments, Trials & Refunds",
    items: [
      {
        q: "When and how is payment collected?",
        a: "Payment for the selected demo or main package is completed online through Razorpay checkout when you submit your booking request. Package pricing is verified securely from our catalog before your order is created.",
      },
      {
        q: "How does the 3-trainer trial work on Main Packages?",
        a: "New customers purchasing a full Main Package start with an intro trial phase. If your first assigned trainer is not the right fit, our sales team coordinates up to three certified trainer trials so you can find the right coach before activating your regular sessions.",
      },
      {
        q: "What happens if none of the trial trainers match what I need?",
        a: "If all three trial coaches are marked as not a fit, your enrollment automatically moves to Refund Review so our admin team can process a refund back to your original Razorpay payment method.",
      },
      {
        q: "What happens after I finish a Demo session?",
        a: "After your demo session is completed, our team follows up to collect your feedback and help you transition to a full training package tailored to your goals.",
      },
    ],
  },
  {
    id: "onboarding-kyc",
    title: "Onboarding & Aadhaar e-KYC",
    items: [
      {
        q: "What happens after I purchase a Main Package?",
        a: "You receive a private onboarding link where you verify your phone number, enter health or injury notes and emergency contact details, and complete quick identity verification before your first trainer session is scheduled.",
      },
      {
        q: "Why do you use Aadhaar Paperless Offline e-KYC ZIP verification?",
        a: "Paperless Offline e-KYC lets us verify your identity reliably and recognize returning clients without storing sensitive government numbers. You upload the password-protected ZIP downloaded from myAadhaar along with your 4-character share code.",
      },
      {
        q: "Do you store my 12-digit Aadhaar number?",
        a: "No. We never store your 12-digit Aadhaar number. Your verification file is stored privately with restricted access, and only verified profile details needed for safe coaching and support are retained.",
      },
    ],
  },
  {
    id: "trainers-privacy",
    title: "Trainers, Videos & Privacy",
    items: [
      {
        q: "How can certified fitness trainers join KP WELLORA?",
        a: "Trainers can apply online through the Become a Trainer page by submitting their personal details, certifications, resume, areas served, and coaching specialization. Approved trainers receive an onboarding invite to set up their account and profile.",
      },
      {
        q: "How do I unlock locked videos in the Video Library?",
        a: "Public preview workouts on the Videos page are free to watch. Complete trainer video series unlock automatically in your customer portal once you are enrolled in an active or completed package.",
      },
      {
        q: "Is KP WELLORA fitness guidance medical advice?",
        a: "No. Workout videos, calculator metrics, and training content are for general fitness guidance only. Always consult a qualified doctor before starting a new routine, and mention any past surgeries or injuries during booking and onboarding.",
      },
      {
        q: "How do I contact support or request data deletion?",
        a: `You can reach our team anytime via the Contact page or by emailing ${BRAND.supportEmail} (use the subject Privacy request for data access or deletion requests in line with our Privacy Policy).`,
      },
    ],
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: groups.flatMap((group) =>
    group.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    }))
  ),
};

export default function FAQPage() {
  return (
    <main className="min-h-screen bg-surface-muted text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ================= HERO BANNER ================= */}
      <section className="relative isolate overflow-hidden border-b border-border bg-ink">
        <Image
          src={HERO_IMAGE}
          alt="KP WELLORA scheduling and personal training guidance"
          fill
          priority
          sizes="100vw"
          quality={80}
          className="-z-20 object-cover object-center"
        />

        <div className="absolute inset-0 -z-10 bg-black/65" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-black/40 to-black/75" />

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
            <span className="text-white/90">FAQs</span>
          </nav>

          <h1 className="max-w-3xl text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
            Frequently Asked{" "}
            <span className="text-wellness-light">Questions</span>
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/80 sm:text-base">
            Clear answers on requesting an in-home demo, next-day trainer
            scheduling, packages, Razorpay payments, e-KYC onboarding, and
            trainer trials.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/book-demo"
              className="inline-flex items-center gap-2 rounded-full bg-wellness px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-wellness-dark"
            >
              Book a Demo
              <ArrowRight size={16} />
            </Link>
            <Link
              href="/packages"
              className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              Explore Packages
            </Link>
          </div>
        </div>
      </section>

      {/* ================= INTERACTIVE FAQ EXPLORER ================= */}
      <FaqExplorer groups={groups} />

      {/* ================= SUPPORT CTA + LEGAL FOOTER BAR ================= */}
      <section className="mx-auto max-w-full px-6 pb-20 md:px-12">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-border bg-ink p-7 text-center text-white shadow-sm sm:flex-row sm:p-9 sm:text-left">
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-wellness/20 text-wellness-light">
              <MessageSquare size={22} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Still have questions?
              </h2>
              <p className="mt-1 text-sm text-white/75">
                Our coordination team is happy to help with scheduling, packages,
                or onboarding.
              </p>
            </div>
          </div>

          <Link
            href="/contact"
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-wellness px-6 py-3 text-sm font-semibold text-white transition hover:bg-wellness-dark sm:w-auto"
          >
            Contact Support
            <ArrowRight size={16} />
          </Link>
        </div>

        <nav
          aria-label="Legal and quick links"
          className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-sm font-semibold text-ink-muted"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/privacy" className="transition hover:text-ink">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-ink">
              Terms of Service
            </Link>
            <Link href="/cookies" className="transition hover:text-ink">
              Cookie Policy
            </Link>
          </div>

          <Link href="/" className="text-ink transition hover:text-wellness">
            ← Back to home
          </Link>
        </nav>
      </section>
    </main>
  );
}
