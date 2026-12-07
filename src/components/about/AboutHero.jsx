"use client";

import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { ArrowRight, ChevronDown } from "lucide-react";
import PackageImage from "@/components/packages/PackageImage";

export default function AboutHero() {
  return (
    <section className="relative isolate min-h-[100svh] overflow-hidden bg-white text-black sm:min-h-screen">
      {/* ================= BACKGROUND IMAGE ================= */}
      <div className="absolute inset-0 -z-10">
        {/* Mobile background: focus on the upper part so her face stays visible */}
        {/* Mobile background */}
        <PackageImage
          src="https://images.pexels.com/photos/39134627/pexels-photo-39134627.jpeg?auto=compress&cs=tinysrgb&w=1000"
          alt="Fitness training at home"
          sizes="(min-width: 640px) 1px, 100vw"
          priority
          className="block h-full w-full object-cover object-[center_15%] sm:hidden"
        />

        {/* Desktop background */}
        <PackageImage
          src="https://images.pexels.com/photos/3838705/pexels-photo-3838705.jpeg?auto=compress&cs=tinysrgb&w=1920"
          alt="Fitness training at home"
          sizes="(min-width: 640px) 100vw, 1px"
          priority
          className="hidden h-full w-full object-cover object-center sm:block"
        />

        {/* Overlay.
            Mobile: clear at the top (image visible), getting darker towards the bottom
            where the text sits, so the text is easy to read.
            sm and up: unchanged. */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/40 to-black/20 max-sm:bg-gradient-to-t max-sm:from-black/90 max-sm:via-black/60 max-sm:via-45% max-sm:to-transparent" />
      </div>

      {/* ================= HERO CONTENT ================= */}
      {/* Mobile: content sits at the bottom (items-end) so the image shows above it.
          sm and up: centred as before. */}
      <div className="relative mx-auto flex min-h-[100svh] max-w-full items-end justify-center px-6 pb-28 pt-[max(2.5rem,env(safe-area-inset-top))] sm:min-h-screen sm:items-center sm:justify-start sm:px-6 sm:py-16 lg:min-h-screen lg:px-12 lg:py-14">
        {/* Mobile: block centred on screen, text left-aligned inside it */}
        <div className="mx-auto w-full max-w-sm text-left sm:mx-0 sm:max-w-2xl md:mt-16">
          {/* Badge */}
          <div
            className="animate-fade-up mb-5 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white/90 px-3.5 py-2 text-[11px] font-medium text-black shadow-sm sm:mb-6 sm:px-4 sm:text-sm"
            style={{ animationDelay: "0.1s" }}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-wellness/75 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-wellness" />
            </span>
            About {BRAND.name}
          </div>

          {/* Heading */}
          <h1
            className="animate-fade-up text-[36px] font-black leading-[1] tracking-[-0.04em] text-white sm:text-6xl md:text-6xl xl:text-7xl"
            style={{ animationDelay: "0.25s" }}
          >
            FITNESS GUIDANCE,
            <br />
            COORDINATED
            <br />
            FOR YOUR{" "}
            <span className="text-wellness">HOME.</span>
          </h1>

          {/* Description */}
          <p
            className="animate-fade-up mt-5 max-w-xl text-[15px] leading-[1.65] text-white/90 sm:mt-7 sm:text-lg sm:leading-7"
            style={{ animationDelay: "0.4s" }}
          >
            {BRAND.name} helps you request an in-home fitness demo. Share your
            goals, location, and preferred times, and our team coordinates with
            a suitable trainer to arrange a demo at your home.
          </p>

          {/* Buttons */}
          <div
            className="animate-fade-up mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:gap-3"
            style={{ animationDelay: "0.55s" }}
          >
            <Link
              href="/book-demo"
              className="group relative inline-flex w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-[#86bb27] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#86bb27]/30 transition-all duration-300 hover:-translate-y-1 hover:bg-[#75a522] hover:shadow-xl active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4"
            >
              {/* Shine sweep on hover */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[400%]"
              />
              <span className="relative">Book a Demo</span>
              <ArrowRight
                size={18}
                className="relative transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>

            <Link
              href="/contact"
              className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-gray-300 bg-white px-6 py-3.5 text-sm font-bold text-black transition-all duration-300 hover:-translate-y-1 hover:border-gray-400 hover:bg-gray-50 hover:shadow-md active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4"
            >
              Contact Us
            </Link>
          </div>

          <p className="sr-only">{BRAND.tagline}</p>
        </div>

        {/* Desktop scroll indicator */}
        <div className="animate-soft-bounce absolute bottom-8 right-8 hidden flex-col items-center gap-2 text-gray-400 lg:flex">
          <span className="text-xs uppercase tracking-widest [writing-mode:vertical-rl]">
            Scroll
          </span>

          <ChevronDown size={18} />
        </div>
      </div>
    </section>
  );
}
