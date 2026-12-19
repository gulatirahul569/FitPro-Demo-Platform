"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Suspense,
  memo,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Search, SlidersHorizontal, X } from "lucide-react";

import { trainers } from "@/data/trainers";
import TrainerCard from "@/components/trainers/TrainerCard";
import MobileTrainersView from "@/components/mobile/MobileTrainersView";
import { DriftBlobs, OrbitRing } from "@/components/ui/Decor";

// ====== HERO BACKGROUND IMAGE ======
const HERO_IMAGE = "/trainers-hero-branded.webp";

const CACHE_KEY = "trainers:public";

const categories = [
  { label: "All Goals", value: "" },
  { label: "Muscle Building", value: "muscle-building" },
  { label: "Weight Loss", value: "weight-loss" },
  { label: "Yoga & Mobility", value: "yoga-mobility" },
  { label: "Fitness & Cardio", value: "fitness-cardio" },
];

// Cards only re-render when their own trainer changes (not on every keystroke)
const MemoTrainerCard = memo(TrainerCard);

function TrainersContent() {
  const searchParams = useSearchParams();
  const urlCategory = searchParams.get("category") || "";
  const [prevUrlCategory, setPrevUrlCategory] = useState(urlCategory);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(urlCategory);
  const [dbTrainers, setDbTrainers] = useState([]);
  const [isLoading, setIsLoading] = useState(true); // only the database part
  const [heroReady, setHeroReady] = useState(false);
  const [intro, setIntro] = useState(true); // first-load card animation only

  if (urlCategory !== prevUrlCategory) {
    setPrevUrlCategory(urlCategory);
    setCategory(urlCategory);
  }

  // Typing stays instant, the list filters a moment later
  const deferredQuery = useDeferredValue(query);

  // Hero fades in right away
  useEffect(() => {
    const id = requestAnimationFrame(() => setHeroReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Stop the intro animation after the first load so filtering never re-animates
  useEffect(() => {
    const id = setTimeout(() => setIntro(false), 1200);
    return () => clearTimeout(id);
  }, []);

  // Load database trainers in the background (local trainers show instantly)
  useEffect(() => {
    const controller = new AbortController();

    // 1) Show last result instantly if we have one
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        Promise.resolve().then(() => {
          if (!controller.signal.aborted) {
            setDbTrainers(parsed);
            setIsLoading(false);
          }
        });
      }
    } catch {}

    // 2) Refresh from the server
    const load = async () => {
      try {
        const response = await fetch("/api/trainers/public", {
          signal: controller.signal,
        });
        const data = await response.json();
        const list = data.trainers || [];

        setDbTrainers(list);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(list));
        } catch {}
      } catch (error) {
        if (error?.name !== "AbortError") {
          // keep whatever we already have
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    load();
    return () => controller.abort();
  }, []);

  const allTrainers = useMemo(() => {
    return [...trainers, ...dbTrainers];
  }, [dbTrainers]);

  const filteredTrainers = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();

    return allTrainers.filter((trainer) => {
      const matchesSearch =
        trainer.name?.toLowerCase().includes(normalizedQuery) ||
        trainer.specialization?.toLowerCase().includes(normalizedQuery) ||
        trainer.location?.toLowerCase().includes(normalizedQuery);

      const matchesCategory = category ? trainer.category === category : true;

      return matchesSearch && matchesCategory;
    });
  }, [allTrainers, deferredQuery, category]);

  const activeCategoryLabel =
    categories.find((item) => item.value === category)?.label || "All Goals";

  const hasFilters = Boolean(query || category);

  const clearFilters = () => {
    setQuery("");
    setCategory("");
  };

  // Only show the grey skeleton if there is truly nothing to show yet
  const showSkeleton = isLoading && allTrainers.length === 0;

  return (
    <>
      <MobileTrainersView
        allTrainers={allTrainers}
        filteredTrainers={filteredTrainers}
        query={query}
        onQueryChange={setQuery}
        category={category}
        onCategoryChange={setCategory}
        onClearFilters={clearFilters}
      />

      <main className="hidden min-h-screen bg-surface text-ink md:block">
      {/* Card entrance animation: opacity + transform only (smooth, no layout shift) */}
      <style>{`
        @keyframes trainer-in {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .trainer-in { animation: trainer-in 450ms ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .trainer-in { animation: none; }
        }
      `}</style>

      {/* =====================================================
          HERO (same style as the Packages page)
      ====================================================== */}
      <section className="relative isolate overflow-hidden border-b border-border bg-surface">
        <Image
          src={HERO_IMAGE}
          alt="KP WELLORA certified personal trainer ready to coach at home"
          fill
          priority
          sizes="100vw"
          quality={90}
          className="-z-20 object-cover object-[68%_20%] sm:object-center"
        />

        {/* Restrained image treatment */}
        <div className="absolute inset-0 -z-10 bg-wellness/5" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/60 to-black/35 sm:bg-gradient-to-r sm:from-black/70 sm:via-black/40 sm:to-black/15" />

        {/* Subtle decorations */}
        <DriftBlobs className="opacity-25" />
        <OrbitRing className="-right-24 top-12 opacity-20 sm:right-0 md:top-16" />

        <div
          className={`relative z-10 mx-auto max-w-full px-6 pb-12 pt-16 transition-[opacity,transform] duration-700 md:px-12 md:pb-20 md:pt-36 ${
            heroReady ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellness-light">
            Find Your Trainer
          </p>

          <h1 className="text-4xl font-black leading-tight tracking-tight text-white sm:text-5xl md:text-7xl">
            Train with
            <span className="block text-wellness-light">the right coach.</span>
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-7 text-white/80 sm:text-base sm:leading-8">
            Every fitness journey is different. Explore certified trainers,
            compare their specialties, and choose someone who understands your
            goals, schedule, and training style.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="#trainers-list"
              className="inline-flex items-center justify-center rounded-xl bg-wellness px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-wellness-dark"
            >
              Explore Trainers
              <ArrowRight size={16} className="ml-2" />
            </Link>

            <Link
              href="/book-demo"
              className="inline-flex items-center justify-center rounded-xl border border-white/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
            >
              Book a Demo
            </Link>
          </div>
        </div>
      </section>

      {/* =====================================================
          FILTERS AND TRAINER LIST
          (blobs removed here: big blurred animations make scrolling jittery)
      ====================================================== */}
      <section className="relative bg-surface-muted">
        <div
          id="trainers-list"
          className="mx-auto max-w-full scroll-mt-24 px-6 py-10 md:px-12 md:py-14"
        >
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-wellness">
                Explore trainers
              </p>

              <h2 className="text-3xl font-black text-ink">Find your match.</h2>
            </div>

            <p className="text-sm text-ink-muted">
              <span className="font-bold text-ink">
                {filteredTrainers.length}
              </span>{" "}
              trainer{filteredTrainers.length !== 1 && "s"} available
              {isLoading && !showSkeleton && (
                <span className="ml-2 text-ink/40">· loading more…</span>
              )}
            </p>
          </div>

          {/* Filter panel */}
          <div className="rounded-3xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row">
              {/* Search */}
              <div className="relative flex-1">
                <Search
                  size={19}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/35"
                />

                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by name, specialization, or location..."
                  className="w-full rounded-full border border-border bg-surface-muted py-3 pl-12 pr-11 text-sm text-ink outline-none transition-colors duration-300 placeholder:text-ink/35 focus:border-wellness focus:ring-4 focus:ring-wellness/10 lg:rounded-2xl lg:py-3.5"
                />

                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink/40 transition-colors hover:bg-wellness hover:text-white"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Select filter */}
              <div className="relative min-w-full sm:min-w-[240px] lg:min-w-[260px]">
                <SlidersHorizontal
                  size={17}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40"
                />

                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  aria-label="Filter trainers by category"
                  className="w-full cursor-pointer rounded-full border border-border bg-surface-muted py-3 pl-11 pr-4 text-sm font-medium text-ink outline-none transition-colors duration-300 focus:border-wellness focus:ring-4 focus:ring-wellness/10 lg:rounded-2xl lg:py-3.5"
                >
                  {categories.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Goal chips */}
            <div className="mt-4 flex flex-nowrap gap-2 overflow-x-auto border-t border-border pt-4 [-ms-overflow-style:none] [mask-image:linear-gradient(to_right,black_88%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-wrap lg:justify-center lg:gap-5 lg:overflow-visible lg:[mask-image:none]">
              {categories.map((item) => (
                <button
                  key={item.value || "all-goals"}
                  type="button"
                  onClick={() => setCategory(item.value)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-xs font-semibold transition-[transform,background-color,border-color,color] duration-300 lg:py-2 ${
                    category === item.value
                      ? "bg-wellness text-white shadow-sm"
                      : "border border-border bg-surface-muted text-ink/60 hover:-translate-y-0.5 hover:border-wellness hover:text-wellness"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active filters */}
          {hasFilters && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <p className="text-sm text-ink/50">Active filters:</p>

              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:bg-wellness hover:text-white"
                >
                  Search: {query}
                  <X size={13} />
                </button>
              )}

              {category && (
                <button
                  type="button"
                  onClick={() => setCategory("")}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:bg-wellness hover:text-white"
                >
                  {activeCategoryLabel}
                  <X size={13} />
                </button>
              )}

              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-ink/60 underline underline-offset-4 transition-colors hover:text-wellness"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Trainer cards */}
          {showSkeleton ? (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                <div
                  key={item}
                  className="overflow-hidden rounded-3xl border border-border bg-surface"
                >
                  <div className="h-64 animate-pulse bg-surface-muted" />

                  <div className="space-y-3 p-5">
                    <div className="h-5 w-2/3 animate-pulse rounded bg-surface-muted" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-surface-muted" />
                    <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredTrainers.length > 0 ? (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {filteredTrainers.map((trainer, index) => (
                <div
                  key={trainer.id}
                  className={intro ? "trainer-in" : undefined}
                  style={
                    intro
                      ? { animationDelay: `${Math.min(index * 50, 250)}ms` }
                      : undefined
                  }
                >
                  <MemoTrainerCard trainer={trainer} />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-10 rounded-3xl border border-dashed border-border bg-surface px-6 py-20 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-wellness/10">
                <Search size={25} className="text-wellness" />
              </div>

              <h2 className="mt-5 text-xl font-black text-ink">
                No trainers found
              </h2>

              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink-muted">
                Try another name, specialization, location, or fitness goal.
              </p>

              <button
                type="button"
                onClick={clearFilters}
                className="mt-6 rounded-full bg-wellness px-6 py-3 text-sm font-bold text-white transition-all duration-300 hover:-translate-y-1 hover:bg-wellness-dark hover:shadow-lg"
              >
                Show all trainers
              </button>
            </div>
          )}
        </div>
      </section>
      </main>
    </>
  );
}

export default function TrainersPage() {
  return (
    <Suspense
      fallback={
        <section className="flex min-h-screen items-center justify-center bg-surface">
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-ink/20 border-t-wellness" />

            <p className="text-sm text-ink-muted">Loading trainers...</p>
          </div>
        </section>
      }
    >
      <TrainersContent />
    </Suspense>
  );
}
