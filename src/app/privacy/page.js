import LegalPageLayout from "@/components/legal/LegalPageLayout";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: "Privacy Policy",
  description:
    "KP WELLORA Privacy Policy – how we collect, verify, protect, and store booking details, Razorpay payment records, Aadhaar offline e-KYC data, trainer documents, and your rights.",
  alternates: { canonical: "/privacy" },
};

const CONTACT_EMAIL = BRAND.supportEmail;
const LAST_UPDATED = "December 14, 2026";

const sections = [
  {
    title: "1. Who we are",
    content: [
      `${BRAND.name} Fitness Pvt. Ltd. (“${BRAND.name}”, “we”, “us”, or “our”) operates an in-home fitness and yoga coaching platform that helps customers book personalized demo sessions and multi-session coaching packages with verified trainers. This Privacy Policy explains what personal data we collect, why we collect it, how it is protected, and what rights you have.`,
      "By accessing or using KP WELLORA, you acknowledge that you have read and understood this Privacy Policy.",
    ],
  },
  {
    title: "2. Information we collect",
    content: [
      "We collect only the information needed to coordinate demo requests, activate coaching packages, verify identity, and keep our platform secure:",
      {
        list: [
          "Demo & booking details: your full name, phone number (with country code), email address, area/PIN code, selected package, fitness goal (including custom goals typed under Other), up to three preferred time slots, and optional notes.",
          "Customer onboarding & safety details: date of birth, gender, full home address, health/injury notes, emergency contact name and phone number, and consent confirmation collected through your private onboarding link.",
          "Aadhaar Paperless Offline e-KYC verification: when completing customer onboarding, you upload your myAadhaar Offline e-KYC ZIP and enter your 4-character share code. We verify demographic details (name, DOB, gender, address, photo, and last 4 digits) and derive a one-way cryptographic HMAC lookup key so returning clients are matched accurately without storing duplicates. We NEVER store your 12-digit Aadhaar number.",
          "Payment & refund records: Razorpay order IDs, payment IDs, transaction status, amounts, and refund references. Card/UPI/bank details are handled directly by Razorpay, not stored on our servers.",
          "Account & trainer application records: account credentials (hashed passwords or Google sign-in), profile details, trainer resumes, certifications, specialization, coaching fee, workout videos, and service areas.",
          "Technical & anti-abuse logs: IP-based rate-limit counters, Cloudflare Turnstile verification tokens, audit logs of administrative actions, and basic server logs.",
        ],
      },
    ],
  },
  {
    title: "3. How we use your information",
    content: [
      "We use your information to:",
      {
        list: [
          "Coordinate and confirm in-home demos and coaching sessions (for tomorrow or later) with a trainer near your PIN code.",
          "Collect upfront package payments through Razorpay and process approved refunds.",
          "Verify identity and recognize returning customers cleanly while preventing duplicate or fraudulent onboarding submissions.",
          "Share essential session details (such as name, address/PIN code, goal, health notes, and confirmed schedule) with your assigned trainer.",
          "Deliver service notifications (booking updates, onboarding links, trial/session confirmations, and receipts) via email and your account dashboard.",
          "Protect routes and forms against spam, automated bots, and unauthorized access.",
          "Comply with Indian tax, accounting, safety, and legal obligations.",
        ],
      },
      "We do not sell or rent your personal data to third parties or advertisers.",
    ],
  },
  {
    title: "4. Legal basis and consent",
    content: [
      "We process personal data in accordance with India’s Digital Personal Data Protection Act, 2023 (DPDP Act) and the Information Technology Act, 2000, relying on your explicit consent (such as onboarding e-KYC and data consent checkboxes), contractual necessity to fulfill your booked sessions, and legitimate security interests. You may withdraw consent at any time by emailing us, though withdrawing consent may prevent us from delivering in-home coaching services.",
    ],
  },
  {
    title: "5. How we share your information",
    content: [
      "We share personal data strictly on a need-to-know basis:",
      {
        list: [
          "Assigned trainers & coordination team: minimum required customer details (name, phone, address/PIN, goal, injury notes, confirmed time) so your trainer can prepare safely and reach your location.",
          "Infrastructure & trusted service providers: MongoDB cloud databases, hosting and private object storage, Razorpay (payments and refunds), Resend (transactional email alerts), Google OAuth (optional sign-in), Cloudflare Turnstile (form bot protection), and YouTube (embedded preview videos).",
          "Legal & safety compliance: where required by court order, law enforcement, or to protect user safety and prevent fraud.",
        ],
      },
    ],
  },
  {
    title: "6. Storage, retention, and security",
    content: [
      "Sensitive verification files (such as customer Aadhaar offline ZIPs and trainer applications/resumes) are stored in access-controlled private storage rather than public URLs, streamed only to verified owners or authorized admins with audit logging.",
      "Passwords are hashed with bcrypt, session cookies are signed, and all traffic runs over HTTPS. We retain booking, transaction, and verification records only for as long as needed to deliver coaching packages, process refunds, and meet legal or accounting duties.",
    ],
  },
  {
    title: "7. Your rights and grievance redressal",
    content: [
      "Subject to applicable law, you may request access to, correction of, nomination for, or deletion/erasure of your personal data at any time.",
      `To exercise your rights or raise a privacy concern, contact our Grievance Officer at ${CONTACT_EMAIL} with the subject “Privacy request”. We aim to acknowledge requests within 48 hours and resolve them within 30 days.`,
    ],
  },
  {
    title: "8. Children & policy updates",
    content: [
      "KP WELLORA is intended for adults aged 18 and above. We do not knowingly collect data from minors. When we update this Privacy Policy, we revise the “Last updated” date at the top of this page.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      accentWord="Policy"
      subtitle="How KP WELLORA collects, verifies, protects, and handles your booking details, e-KYC verification files, payment records, and personal data."
      lastUpdated={LAST_UPDATED}
      heroImage="/images/pexels-3184291.webp"
      heroAlt="KP WELLORA privacy and data protection"
      sections={sections}
      currentHref="/privacy"
    />
  );
}
