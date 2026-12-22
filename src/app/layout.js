import "./globals.css";
import { headers } from "next/headers";
import SessionWrapper from "@/components/providers/SessionWrapper";
import Chrome from "@/components/layout/Chrome";
import WhatsAppButton from "@/components/WhatsAppButton";
import { BRAND } from "@/lib/brand";
import { isComingSoonEnabled } from "@/lib/launchMode";

export const metadata = {
  title: {
    default: `${BRAND.name} | Book an In-Home Fitness Demo`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Book an in-home fitness demo with a trainer matched to your goals and location. Personalized coaching, coordinated by our team.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#86bb27",
};

export default async function RootLayout({ children }) {
  const reqHeaders = await headers();
  const comingSoon =
    reqHeaders.get("x-coming-soon") === "1" || isComingSoonEnabled();

  if (comingSoon) {
    return (
      <html lang="en" className="bg-[#0b0d10]">
        <body className="bg-[#0b0d10] text-white antialiased">{children}</body>
      </html>
    );
  }

  return (
    <html lang="en" data-scroll-behavior="smooth" className="bg-white">
      <body className="bg-white text-ink">
        <SessionWrapper>
          <Chrome>{children}</Chrome>
        </SessionWrapper>
        <WhatsAppButton />
      </body>
    </html>
  );
}
