import {
  CalendarCheck,
  ClipboardCheck,
  Home,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import { BRAND } from "@/lib/brand";
import PackageImage from "@/components/packages/PackageImage";
import { SpinBadge } from "@/components/ui/Decor";

// Images live in /public, referenced from the site root.
const WHY_MOBILE = "/17.webp";
const WHY_DESKTOP = "/demo2.webp";

// Keep these to claims the client can back up.
// Add "Certified Trainers" or "Verified Profiles" back only once the client confirms them.
const benefits = [
  {
    title: "Trainer matched to your needs",
    icon: UserRoundCheck,
  },
  {
    title: "Matched to your area",
    icon: MapPin,
  },
  {
    title: "Appointments confirmed with you",
    icon: CalendarCheck,
  },
  {
    title: "Training at your home",
    icon: Home,
  },
  {
    title: "Personalized plans",
    icon: ClipboardCheck,
  },
  {
    title: "Support through onboarding",
    icon: MessageCircle,
  },
];

export default function WhyChooseUs() {
  return (
    <section className="bg-[#e6e8f2] px-6 py-12 sm:px-6 sm:py-16 md:px-8 md:py-12 lg:px-6">
      <div className="mx-auto grid max-w-full grid-cols-1 items-center gap-8 sm:gap-10 md:grid-cols-2 md:gap-12 lg:gap-16 lg:px-6">
        {/* ================= BENEFITS / LEFT ================= */}
        <Reveal>
          <div className="flex flex-col justify-center">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#46670f] sm:mb-4 sm:text-xs">
              The {BRAND.name} Difference
            </p>

            <h2 className="text-2xl font-black uppercase leading-tight text-slate-900 sm:text-3xl md:text-4xl lg:text-5xl">
              Built for
              <br />
              <span className="bg-slate-600 bg-clip-text text-transparent">
                better training.
              </span>
            </h2>

            <p className="mt-5 max-w-xl text-sm leading-6 text-slate-600 sm:mt-6 sm:text-base sm:leading-7">
              Our team matches you with a suitable trainer, coordinates the
              demo time with you, and supports you from your first session
              onwards.
            </p>

            {/* Benefit grid */}
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:mt-8 sm:grid-cols-2 sm:gap-3">
              {benefits.map((benefit, index) => {
                const Icon = benefit.icon;

                return (
                  <div
                    key={benefit.title}
                    className="group flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 shadow-sm shadow-slate-900/5 transition-all duration-300 hover:-translate-y-1 hover:border-wellness hover:bg-white hover:shadow-lg hover:shadow-slate-900/10 sm:rounded-xl sm:px-4 sm:py-4"
                    style={{
                      transitionDelay: `${index * 30}ms`,
                    }}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-wellness/10 text-wellness transition-all duration-300 group-hover:scale-110 group-hover:bg-wellness group-hover:text-white sm:h-10 sm:w-10">
                      <Icon size={18} strokeWidth={2} />
                    </div>

                    <span className="text-xs font-semibold text-slate-800 sm:text-sm">
                      {benefit.title}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom message */}
            <div className="group/msg mt-6 border-t border-slate-200 pt-5 sm:mt-8 sm:pt-6 md:mt-10 md:pt-7">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-600 text-white transition-transform duration-300 group-hover/msg:scale-110 group-hover/msg:rotate-12 sm:h-11 sm:w-11 md:h-12 md:w-12">
                  <Sparkles size={18} />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-900 sm:text-base">
                    Your fitness, made simpler.
                  </p>

                  <p className="mt-1 text-xs text-slate-700 sm:text-sm">
                    Try a demo first, then choose the package that fits you.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* ================= IMAGE / RIGHT ================= */}
        <Reveal delay={120}>
          <div className="group relative mx-auto w-full max-w-md sm:max-w-lg md:mb-0 lg:max-w-none">
            {/* Offset background frame */}
            <div className="absolute -right-3 -top-3 h-full w-full rounded-2xl border border-slate-200 bg-white sm:-right-4 sm:-top-4 sm:rounded-3xl" />

            <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xl shadow-slate-900/10 sm:h-80 md:h-96 lg:h-[580px]">
              {/* Mobile image */}
              <PackageImage
                src={WHY_MOBILE}
                alt="Personal trainer coaching a client during a workout"
                sizes="(max-width: 639px) 100vw, 1px"
                className="block h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105 sm:hidden"
              />

              {/* Desktop image */}
              <PackageImage
                src={WHY_DESKTOP}
                alt="Personal trainer coaching a client during a workout"
                sizes="(min-width: 640px) 50vw, 1px"
                loading="eager"
                className="hidden h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105 sm:block"
              />

              {/* Dark fade so the white text stays readable */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/20 to-transparent" />

              <div className="absolute bottom-0 left-0 right-0 p-4 pb-24 text-white sm:p-5 sm:pb-24 md:p-6 md:pb-24 lg:p-8 lg:pb-24">
                <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-white/80 sm:text-xs">
                  Training that fits your life
                </p>

                <h3 className="max-w-sm text-lg font-bold leading-tight text-white sm:text-xl md:text-2xl lg:text-3xl">
                  The right trainer for your goals, at your door.
                </h3>
              </div>
            </div>

            {/* Rotating badge sitting on the image's top-left corner (sm and up) */}
            <SpinBadge
              text="Matched to you • Trained at home •"
              className="!z-20 -left-6 -top-6 rounded-full bg-white shadow-xl shadow-slate-900/15 lg:-left-8 lg:-top-8"
            />

            {/* Floating card (gentle drift) */}
            <div className="animate-float-slower absolute -bottom-4 left-3 right-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/10 sm:-bottom-5 sm:left-4 sm:right-auto sm:w-72 sm:rounded-2xl sm:p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-600 text-white sm:h-11 sm:w-11">
                <ShieldCheck size={20} />
              </div>

              <div>
                <p className="text-xs font-bold text-slate-900 sm:text-sm">
                  Confirmed with you first
                </p>

                <p className="mt-0.5 text-[10px] text-slate-500 sm:text-xs">
                  No demo is booked without your agreement.
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}