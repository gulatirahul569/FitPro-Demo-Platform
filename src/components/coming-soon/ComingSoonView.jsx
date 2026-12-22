import Image from "next/image";
import { BRAND } from "@/lib/brand";

export default function ComingSoonView() {
  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-[#0b0d10]">
      {/* Mobile Coming Soon Banner (< 768px) */}
      <div className="relative h-dvh w-full md:hidden">
        <Image
          src="/coming-soon-mobile.webp"
          alt={`${BRAND.name} — A New Era of Fitness Is Coming. Coming Soon.`}
          fill
          priority
          sizes="100vw"
          quality={90}
          className="object-fill"
        />
      </div>

      {/* Desktop & Tablet Coming Soon Banner (>= 768px) */}
      <div className="relative hidden h-dvh w-full md:block">
        <Image
          src="/coming-soon-desktop.webp"
          alt={`${BRAND.name} — A New Era of Fitness Is Coming. Coming Soon.`}
          fill
          priority
          sizes="100vw"
          quality={90}
          className="object-fill"
        />
      </div>
    </main>
  );
}
