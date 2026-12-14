import LegalPageLayout from "@/components/legal/LegalPageLayout";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: "Cookie Policy",
  description:
    "KP WELLORA Cookie Policy – details on strictly necessary authentication and onboarding cookies, browser storage, third-party services, and how to manage cookies.",
  alternates: { canonical: "/cookies" },
};

const CONTACT_EMAIL = BRAND.supportEmail;
const LAST_UPDATED = "December 14, 2026";

const cookieInventory = [
  {
    name: "Authentication & CSRF Cookies (authjs.session-token, authjs.csrf-token)",
    category: "Strictly Necessary",
    purpose:
      "Set by NextAuth / Auth.js to keep logged-in customers, trainers, sales staff, and admins authenticated safely and prevent cross-site request forgery.",
  },
  {
    name: "Customer Onboarding Verification Cookie (kpwellora_ob_v)",
    category: "Strictly Necessary (HTTP-only, HMAC-signed)",
    purpose:
      "Temporarily confirms that you passed the phone-number verification step on your `/onboarding/[token]` link so you can complete identity e-KYC smoothly.",
  },
  {
    name: "Browser Session Cache (sessionStorage: videos:public)",
    category: "Performance / Functional",
    purpose:
      "Caches the public workout video catalog temporarily in your browser tab so navigating back to `/videos` feels instant without repeated API calls.",
  },
  {
    name: "Payment & Bot-Protection Cookies (Razorpay, Cloudflare Turnstile)",
    category: "Third-Party Security & Checkout",
    purpose:
      "Set when you trigger Razorpay checkout on `/book-demo` or interact with Cloudflare Turnstile verification to prevent automated spam requests and process payments safely.",
  },
];

const sections = [
  {
    title: "1. What are cookies and browser storage?",
    content: [
      "Cookies are small text files saved by your browser when you visit a website. Alongside HTTP cookies, modern web apps use browser `sessionStorage` to keep temporary non-sensitive state during your visit.",
      "We do NOT use third-party advertising trackers or sell cookie data to ad networks.",
    ],
  },
  {
    title: "2. Cookies & storage used on KP WELLORA",
    content: [
      "The table below summarizes the exact cookies and browser storage mechanisms used across our platform:",
    ],
  },
  {
    title: "3. Third-party services",
    content: [
      "When you complete a booking payment, verify a form, sign in with Google, or play embedded training videos, trusted third parties such as Razorpay, Cloudflare Turnstile, Google OAuth, and YouTube may set their own technical cookies in accordance with their privacy policies.",
    ],
  },
  {
    title: "4. Managing or blocking cookies",
    content: [
      "You can view, block, or delete cookies anytime via your browser settings (Chrome, Safari, Firefox, Edge).",
      "Please note that blocking strictly necessary cookies (`authjs.*` or `kpwellora_ob_v`) will prevent signing in to your portal or submitting the customer onboarding form after phone verification.",
    ],
  },
  {
    title: "5. Updates & contact",
    content: [
      `We update this Cookie Policy whenever our cookies or storage providers change. For questions, contact ${CONTACT_EMAIL} or read our Privacy Policy.`,
    ],
  },
];

export default function CookiesPage() {
  const inventoryCards = (
    <div className="mt-4 space-y-3">
      {cookieInventory.map((item) => (
        <div
          key={item.name}
          className="rounded-2xl border border-border bg-surface-muted p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">{item.name}</h3>
            <span className="rounded-full bg-wellness/15 px-3 py-0.5 text-[11px] font-bold text-wellness-dark">
              {item.category}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-6 text-ink-muted">
            {item.purpose}
          </p>
        </div>
      ))}
    </div>
  );

  return (
    <LegalPageLayout
      title="Cookie Policy"
      accentWord="Policy"
      subtitle="Transparent details on the session, security, onboarding, payment, and performance cookies used across KP WELLORA."
      lastUpdated={LAST_UPDATED}
      heroImage="/images/pexels-416778.webp"
      heroAlt="KP WELLORA cookie and security policy"
      sections={sections}
      currentHref="/cookies"
      childrenAfterSection={{
        "2. Cookies & storage used on KP WELLORA": inventoryCards,
      }}
    />
  );
}
