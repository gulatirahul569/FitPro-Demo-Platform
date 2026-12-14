import LegalPageLayout from "@/components/legal/LegalPageLayout";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: "Terms of Service",
  description:
    "KP WELLORA Terms of Service – booking rules, next-day scheduling, upfront Razorpay payments, 3-trainer trials, refund reviews, onboarding verification, and platform conduct.",
  alternates: { canonical: "/terms" },
};

const CONTACT_EMAIL = BRAND.supportEmail;
const LAST_UPDATED = "December 14, 2026";

const sections = [
  {
    title: "1. Acceptance and eligibility",
    content: [
      `These Terms of Service (“Terms”) form a binding agreement between you and ${BRAND.name} Fitness Pvt. Ltd. (“${BRAND.name}”, “we”, “us”, or “our”). By accessing our website, booking a demo or coaching package, applying as a trainer, or creating an account, you agree to these Terms and our Privacy Policy and Cookie Policy.`,
      "You must be at least 18 years old and legally competent to enter into a contract to book coaching sessions or join as a trainer.",
    ],
  },
  {
    title: "2. Booking requests and next-day scheduling rule",
    content: [
      "All bookings on `/book-demo` require selecting a package, entering accurate contact details and location/PIN code, selecting or specifying a fitness goal, and choosing up to three preferred date and time slots on separate days.",
      "To give our coordination team sufficient time to check local trainer availability and assign a qualified coach, preferred booking dates must be scheduled for tomorrow (next calendar day in IST) or later. Same-day demo requests are not supported.",
      "Submitting preferred slots shares your availability with our team; a specific session date and time is finalized only once our coordination team and an assigned trainer confirm the booking.",
    ],
  },
  {
    title: "3. Payments, Main Packages, and 3-Trainer Trial Policy",
    content: [
      "Full payment for the selected Demo Package or Main Package is collected upfront online via Razorpay at the time of booking submission. All prices are verified server-side against our active package catalog.",
      "Demo Packages cover a single trial coaching session. Main Packages include multiple sessions (e.g., 8 sessions) and begin with an intro trial phase for new customers:",
      {
        list: [
          "Up to 3 trainer trials: if your assigned intro trainer is not a match, you can decline and our team will coordinate another trainer—up to three distinct trainer attempts.",
          "Trainer cancellations or no-shows: if a trainer declines or misses an intro session before your verdict, that attempt does not count against your three-trainer limit.",
          "Returning customers: returning customers verified during onboarding may start directly with a selected trainer without repeating the trial phase.",
        ],
      },
    ],
  },
  {
    title: "4. Refunds and cancellations",
    content: [
      "If all three trial trainer attempts on a Main Package end without an approved match, your enrollment automatically enters Refund Review. Our admin team reviews any completed trial usage and processes eligible refunds back to your original Razorpay payment method.",
      "Once you approve a trainer and your regular sessions become active, completed sessions are non-refundable unless required by applicable consumer law or approved under exceptional review.",
    ],
  },
  {
    title: "5. Customer onboarding and e-KYC verification",
    content: [
      "For Main Packages, you must complete your personalized onboarding link—including phone verification, emergency contact, health/injury disclosure, data consent, and Paperless Offline Aadhaar e-KYC ZIP verification—before sessions can be scheduled or started.",
      "You represent that all personal details, health disclosures, and verification documents you provide are authentic and belong to you.",
    ],
  },
  {
    title: "6. Trainer applications and platform content",
    content: [
      "Fitness trainers applying through `/become-trainer` or uploading profile details, pricing, certifications, and workout videos must provide truthful, non-infringing credentials and comply with safety, verification, and compliance rules.",
      "We reserve the right to approve, reject, delist, suspend, or remove trainer profiles or videos that violate quality, safety, or compliance standards.",
    ],
  },
  {
    title: "7. Health & fitness disclaimer",
    content: [
      "KP WELLORA coaching sessions, workout videos, and the BMI Calculator provide general fitness guidance, not medical diagnosis or treatment. Physical exercise carries inherent risk of injury. Consult a licensed physician before starting any program—especially if you have pre-existing medical conditions, injuries, or are pregnant—and stop immediately if you feel pain, dizziness, or shortness of breath.",
    ],
  },
  {
    title: "8. Acceptable use & intellectual property",
    content: [
      "You agree not to submit fraudulent bookings, impersonate others, upload malicious files, bypass verification or rate limits, scrape platform content, or share locked training videos without authorization.",
      "All platform branding, code, designs, and curated media remain the intellectual property of KP WELLORA or its licensors.",
    ],
  },
  {
    title: "9. Limitation of liability & governing law",
    content: [
      'The platform is provided on an “as is” and “as available” basis to the extent permitted by law. Our aggregate liability for claims arising from platform services is limited to the fees actually paid by you to KP WELLORA in the preceding 12 months.',
      `These Terms are governed by the laws of India, with courts at S.A.S. Nagar (Mohali), Punjab, India holding exclusive jurisdiction. For questions or disputes, email ${CONTACT_EMAIL}.`,
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      accentWord="Service"
      subtitle="The booking rules, payment terms, 3-trainer trial & refund policy, onboarding verification requirements, and responsibilities governing KP WELLORA."
      lastUpdated={LAST_UPDATED}
      heroImage="/images/pexels-3823039.webp"
      heroAlt="KP WELLORA coaching terms and service policy"
      sections={sections}
      currentHref="/terms"
    />
  );
}
