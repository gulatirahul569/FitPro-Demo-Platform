import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: "Terms of Service",
  description:
    "KP WELLORA Terms of Service – the rules, responsibilities, and legal terms that apply when you use the KP WELLORA platform.",
  alternates: { canonical: "/terms" },
};

// TODO: replace with your real contact details before launch.
const CONTACT_EMAIL = "support@kpwellora.example";
const LAST_UPDATED = "October 16, 2026";

// Each block is either a paragraph (string) or { list: [...] }.
const sections = [
  {
    title: "1. Acceptance of terms",
    content: [
      `These Terms of Service (“Terms”) form a binding agreement between you and ${BRAND.name} (“KP WELLORA”, “we”, “us”, or “our”) and govern your access to and use of our website and services (the “Platform”). By accessing or using KP WELLORA, you confirm that you have read, understood, and agree to be bound by these Terms and our Privacy Policy and Cookie Policy. If you do not agree, do not use the Platform.`,
    ],
  },
  {
    title: "2. Eligibility",
    content: [
      "You must be at least 18 years old and capable of entering into a legally binding contract under applicable law to use KP WELLORA. If you use the Platform on behalf of a business, you represent that you have authority to bind that business to these Terms.",
    ],
  },
  {
    title: "3. Demo requests and bookings",
    content: [
      "You may submit a demo request by providing your name, contact details, location or PIN code, fitness goal, package interest, preferred time slots, and any other information requested through the demo form.",
      "Submitting a demo request does not confirm a demo. A demo is confirmed only after a suitable trainer and time are agreed between you and our team and, where applicable, the required demo booking fee has been completed.",
      "We do not guarantee trainer availability for every location, date, or time slot. Availability depends on trainer coverage, scheduling, and other operational factors.",
    ],
  },
  {
    title: "4. Your account",
    content: [
      "Some features may require you to create an account. You agree to provide accurate, current, and complete information and to keep it updated. You are responsible for safeguarding your login credentials and for all activity that occurs under your account. Notify us immediately at the email address in section 17 if you suspect unauthorised use.",
    ],
  },
  {
    title: "5. Use of the platform",
    content: [
      "You agree to use KP WELLORA only for lawful purposes and in accordance with these Terms. You must not:",
      {
        list: [
          "Provide false, misleading, or impersonating information.",
          "Submit duplicate, fraudulent, or abusive demo requests.",
          "Harass, abuse, defraud, or discriminate against our team, trainers, or other users.",
          "Upload content that is unlawful, defamatory, obscene, infringing, or otherwise harmful.",
          "Scrape, crawl, or copy the Platform or its data by automated means without our written permission.",
          "Attempt to gain unauthorised access to, disrupt, or overload the Platform, its servers, or networks.",
          "Introduce viruses, malware, or any harmful code.",
          "Use the Platform to send spam or unsolicited promotional messages.",
          "Circumvent or interfere with security or access-control features.",
        ],
      },
    ],
  },
  {
    title: "6. Trainer services",
    content: [
      "KP WELLORA coordinates demo requests and helps connect customers with suitable trainers for in-home demos. KP WELLORA is not a party to any arrangement, session, membership, or transaction between a customer and a trainer beyond the services expressly provided through the Platform.",
      "Trainers are responsible for the services they provide, for maintaining any licences, certifications, insurance, and permits required by law, and for complying with applicable professional and safety standards.",
    ],
  },
  {
    title: "7. Health and fitness disclaimer",
    content: [
      "Content on KP WELLORA is provided for general information only and is not medical advice. Physical exercise carries inherent risks. Consult a qualified healthcare professional before starting any fitness programme, particularly if you have a medical condition, injury, or are pregnant. You participate in any training activity at your own risk, and you should stop immediately and seek medical help if you feel pain, dizziness, or discomfort.",
    ],
  },
  {
    title: "8. User content",
    content: [
      'You retain ownership of the content you submit to KP WELLORA, such as profile details, photos, reviews, messages, and demo-request information (“User Content”). By submitting it, you grant KP WELLORA a non-exclusive, worldwide, royalty-free licence to host, store, display, reproduce, and distribute that content solely to operate, promote, and improve the Platform. You represent that you own or have the necessary rights to the content and that it does not violate any law or third-party rights. We may remove any content that we reasonably believe breaches these Terms, without prior notice.',
    ],
  },
  {
    title: "9. Fees and payments",
    content: [
      "Basic access to KP WELLORA is currently free. Demo fees, package prices, taxes, billing terms, and refund conditions, where applicable, will be clearly shown before you make a payment.",
      "Where a demo booking fee applies, it is collected only after a suitable trainer and demo time have been agreed. Payment confirmation may be subject to verification by the payment provider.",
      "Cancellation, rescheduling, refund, and no-show rules will be communicated before payment or shown on the relevant booking or payment page.",
    ],
  },
  {
    title: "10. Intellectual property",
    content: [
      "The Platform, including its design, logos, text, graphics, software, and other materials (excluding User Content), is owned by or licensed to KP WELLORA and is protected by intellectual property laws. Subject to these Terms, we grant you a limited, revocable, non-exclusive, non-transferable licence to access and use the Platform for personal or legitimate business purposes. You may not copy, modify, distribute, or create derivative works from any part of the Platform without our written consent.",
    ],
  },
  {
    title: "11. Third-party links and services",
    content: [
      "The Platform may contain links to third-party websites or services that we do not own or control. We are not responsible for their content, policies, or practices, and accessing them is at your own risk.",
    ],
  },
  {
    title: "12. Disclaimer of warranties",
    content: [
      'The Platform is provided on an “as is” and “as available” basis, without warranties of any kind, whether express or implied, including warranties of merchantability, fitness for a particular purpose, accuracy, and non-infringement. We do not warrant that the Platform will be uninterrupted, secure, or error-free.',
    ],
  },
  {
    title: "13. Limitation of liability",
    content: [
      "To the maximum extent permitted by law, KP WELLORA and its owners, directors, employees, and affiliates will not be liable for any indirect, incidental, special, consequential, or punitive damages, or for any loss of profits, data, goodwill, or business, arising from or related to your use of, or inability to use, the Platform or any third-party services accessed through it, including any injury or loss arising from training activities. Where liability cannot be excluded, our total aggregate liability to you will not exceed the greater of the amount you paid to KP WELLORA in the 12 months before the claim or INR 1,000. Nothing in these Terms limits liability that cannot be limited under applicable law.",
    ],
  },
  {
    title: "14. Indemnification",
    content: [
      "You agree to indemnify and hold harmless KP WELLORA and its owners, directors, employees, and affiliates from any claims, damages, losses, and expenses (including reasonable legal fees) arising from your use of the Platform, your User Content, your breach of these Terms, or your violation of any law or third-party rights.",
    ],
  },
  {
    title: "15. Suspension and termination",
    content: [
      "We may suspend or terminate your access to KP WELLORA at any time, with or without notice, if we believe you have violated these Terms or applicable law, or to protect the Platform and its users. You may stop using the Platform and delete your account at any time. Provisions that by their nature should survive termination, including sections 8, 10, and 12 to 14, will continue to apply.",
    ],
  },
  {
    title: "16. Governing law and disputes",
    content: [
      "These Terms are governed by the laws of India. Subject to any mandatory consumer protection rights that apply to you, the courts at S.A.S. Nagar (Mohali), Punjab, India will have exclusive jurisdiction over any dispute arising out of or relating to these Terms or the Platform. We encourage you to contact us first so we can try to resolve any issue informally.",
    ],
  },
  {
    title: "17. Changes to these terms",
    content: [
      'We may revise these Terms from time to time. We will update the “Last updated” date above and, for material changes, provide reasonable notice through the Platform or by email. Your continued use of KP WELLORA after the changes take effect constitutes acceptance of the revised Terms.',
    ],
  },
  {
    title: "18. General",
    content: [
      "These Terms, together with our Privacy Policy and Cookie Policy, are the entire agreement between you and KP WELLORA regarding the Platform. If any provision is found unenforceable, the remaining provisions stay in effect. Our failure to enforce any right is not a waiver of it. You may not assign these Terms without our consent; we may assign them in connection with a merger, acquisition, or sale of assets.",
    ],
  },
  {
    title: "19. Contact us",
    content: [
      `Questions about these Terms? Email us at ${CONTACT_EMAIL}.`,
    ],
  },
];

function Block({ block }) {
  if (typeof block === "string") {
    return <p className="mt-2">{block}</p>;
  }

  return (
    <ul className="mt-2 list-disc space-y-1.5 pl-5">
      {block.list.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#070d17] pt-8 text-white lg:pt-24">
      <div className="mx-auto max-w-5xl px-6 pb-20 md:px-12">
        <Reveal>
          <h1 className="text-3xl font-black text-white sm:text-4xl">
            Terms of Service
          </h1>

          <p className="mt-2 text-xs text-white/40">
            Last updated: {LAST_UPDATED}
          </p>

          <div className="mt-6 space-y-6 text-sm leading-7 text-white/60">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-base font-bold text-white">
                  {section.title}
                </h2>

                {section.content.map((block, i) => (
                  <Block key={i} block={block} />
                ))}
              </section>
            ))}
          </div>

          <nav
            aria-label="Legal pages"
            className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-6 text-sm font-semibold"
          >
            <Link
              href="/privacy"
              className="text-white transition-colors hover:text-white/60"
            >
              Privacy Policy
            </Link>

            <Link
              href="/cookies"
              className="text-white transition-colors hover:text-white/60"
            >
              Cookie Policy
            </Link>
          </nav>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-white/60"
          >
            ← Back to home
          </Link>
        </Reveal>
      </div>
    </main>
  );
}