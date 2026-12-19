"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useEffect, useMemo, useState, useDeferredValue } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Eye,
  Play,
  Search,
  SlidersHorizontal,
  Star,
  Video,
  X,
} from "lucide-react";

import { videos as mockVideos } from "@/data/videos";
import PackageImage from "@/components/packages/PackageImage";
import MobileVideosView from "@/components/mobile/MobileVideosView";
import { DriftBlobs, OrbitRing } from "@/components/ui/Decor";

// ====== HERO BACKGROUND IMAGE ======
const HERO_IMAGE = "/videos-recording-hero.webp";

const CACHE_KEY = "videos:public";

const categories = [
  { label: "All Videos", value: "" },
  { label: "Muscle Building", value: "muscle-building" },
  { label: "Weight Loss", value: "weight-loss" },
  { label: "Yoga & Mobility", value: "yoga-mobility" },
  { label: "Fitness & Cardio", value: "fitness-cardio" },
];

const categoryLabelMap = Object.fromEntries(
  categories.filter((c) => c.value).map((c) => [c.value, c.label])
);

function formatCategory(cat) {
  if (!cat) return "Trainer Video";
  return (
    categoryLabelMap[cat.toLowerCase()] ||
    cat
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")
  );
}

function VideosContent() {
  const searchParams = useSearchParams();
  const urlCategory = searchParams.get("category") || "";
  const urlTrainer = (searchParams.get("trainer") || "").trim();
  const [prevUrlCategory, setPrevUrlCategory] = useState(urlCategory);
  const [prevUrlTrainer, setPrevUrlTrainer] = useState(urlTrainer);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(urlCategory);
  const [trainerFilter, setTrainerFilter] = useState(urlTrainer);
  const [sortBy, setSortBy] = useState("featured");
  const [dbVideos, setDbVideos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [heroReady, setHeroReady] = useState(false);
  const [intro, setIntro] = useState(true);

  if (urlCategory !== prevUrlCategory) {
    setPrevUrlCategory(urlCategory);
    setCategory(urlCategory);
  }
  if (urlTrainer !== prevUrlTrainer) {
    setPrevUrlTrainer(urlTrainer);
    setTrainerFilter(urlTrainer);
  }

  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    const id = requestAnimationFrame(() => setHeroReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setIntro(false), 1200);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const loadVideos = async () => {
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          setDbVideos(JSON.parse(cached));
          setIsLoading(false);
        }
      } catch {}

      try {
        const response = await fetch("/api/videos/public", {
          signal: controller.signal,
        });
        const data = await response.json();
        const list = data.videos || [];

        setDbVideos(list);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(list));
        } catch {}
      } catch (error) {
        if (error?.name !== "AbortError") {}
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    loadVideos();
    return () => controller.abort();
  }, []);

  const allVideos = useMemo(() => {
    return [...mockVideos, ...dbVideos];
  }, [dbVideos]);

  const filteredVideos = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();
    const normalizedTrainer = trainerFilter.trim().toLowerCase();

    const matched = allVideos.filter((video) => {
      const matchesSearch =
        video.title?.toLowerCase().includes(normalizedQuery) ||
        video.trainer?.toLowerCase().includes(normalizedQuery) ||
        video.category?.toLowerCase().includes(normalizedQuery) ||
        video.description?.toLowerCase().includes(normalizedQuery);

      const matchesCategory = category
        ? video.category?.toLowerCase() === category.toLowerCase()
        : true;

      const matchesTrainer = normalizedTrainer
        ? String(video.trainerId || "").toLowerCase() === normalizedTrainer ||
          video.trainer?.toLowerCase().includes(normalizedTrainer)
        : true;

      return matchesSearch && matchesCategory && matchesTrainer;
    });

    if (sortBy === "rating") {
      return [...matched].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    if (sortBy === "title") {
      return [...matched].sort((a, b) =>
        (a.title || "").localeCompare(b.title || "")
      );
    }
    return matched;
  }, [allVideos, deferredQuery, category, trainerFilter, sortBy]);

  const activeCategoryLabel =
    categories.find((item) => item.value === category)?.label || "All Videos";

  const activeTrainerLabel = useMemo(() => {
    if (!trainerFilter) return "";
    const match = allVideos.find(
      (v) =>
        String(v.trainerId || "").toLowerCase() === trainerFilter.toLowerCase() ||
        v.trainer?.toLowerCase() === trainerFilter.toLowerCase()
    );
    return match?.trainer || trainerFilter;
  }, [allVideos, trainerFilter]);

  const hasFilters = Boolean(
    query || category || trainerFilter || sortBy !== "featured"
  );

  const clearFilters = () => {
    setQuery("");
    setCategory("");
    setTrainerFilter("");
    setSortBy("featured");
  };

  const showSkeleton = isLoading && allVideos.length === 0;

  return (
    <>
      <MobileVideosView
        videos={allVideos}
        query={query}
        onQueryChange={setQuery}
        initialTrainerFilter={trainerFilter}
      />

      <main className="hidden min-h-screen bg-surface text-ink md:block">
      <style>{`
        @keyframes video-in {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .video-in { animation: video-in 450ms ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .video-in { animation: none; }
        }
      `}</style>

      {/* =====================================================
          HERO (Same style as Trainers page)
      ====================================================== */}
      <section className="relative isolate overflow-hidden border-b border-border bg-surface">
        <Image
          src={HERO_IMAGE}
          alt="KP WELLORA certified trainer guiding an in-home workout session"
          fill
          priority
          sizes="100vw"
          quality={90}
          className="-z-20 object-cover object-[72%_20%] sm:object-center"
        />

        <div className="absolute inset-0 -z-10 bg-wellness/5" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/65 to-black/40 sm:bg-gradient-to-r sm:from-black/75 sm:via-black/45 sm:to-black/15" />

        <DriftBlobs className="opacity-25" />
        <OrbitRing className="-right-24 top-12 opacity-20 sm:right-0 md:top-16" />

        <div
          className={`relative z-10 mx-auto max-w-full px-6 pb-12 pt-16 transition-[opacity,transform] duration-700 md:px-12 md:pb-20 md:pt-36 ${
            heroReady ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-wellness-light">
            Training Library
          </p>

          <h1 className="text-4xl font-black leading-tight tracking-tight text-white sm:text-5xl md:text-7xl">
            Choose a workout
            <span className="block text-wellness-light">that moves you.</span>
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-7 text-white/80 sm:text-base sm:leading-8">
            Explore workouts, tips, and training sessions from certified KP WELLORA trainers. 
            Train at your own pace, on your own schedule, from anywhere in the world.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="#video-list"
              className="inline-flex items-center justify-center rounded-xl bg-wellness px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-wellness-dark"
            >
              Explore Library
              <ArrowRight size={16} className="ml-2" />
            </Link>

            <Link
              href="/trainers"
              className="inline-flex items-center justify-center rounded-xl border border-white/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
            >
              Find a Coach
            </Link>
          </div>
        </div>
      </section>

      {/* =====================================================
          FILTERS AND VIDEO LIST
      ====================================================== */}
      <section className="relative bg-surface-muted">
        <div
          id="video-list"
          className="mx-auto max-w-full scroll-mt-24 px-6 py-10 md:px-12 md:py-14"
        >
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-wellness">
                Explore videos
              </p>
              <h2 className="text-3xl font-black text-ink">Choose your video.</h2>
            </div>

            <p className="text-sm text-ink-muted">
              <span className="font-bold text-ink">
                {filteredVideos.length}
              </span>{" "}
              video{filteredVideos.length !== 1 && "s"} available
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
                  placeholder="Search by title, trainer, or workout type..."
                  className="w-full rounded-full border border-border bg-surface-muted py-3.5 pl-12 pr-11 text-sm text-ink outline-none transition-colors duration-300 placeholder:text-ink/35 focus:border-wellness focus:ring-4 focus:ring-wellness/10 lg:rounded-2xl"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink/40 transition-colors hover:bg-black hover:text-white"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Filter dropdowns: stacked on phone, 2-col on tablet, inline on desktop */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:w-auto">
                {/* Category select filter */}
                <div className="relative min-w-0 sm:min-w-[200px] lg:min-w-[220px]">
                  <SlidersHorizontal
                    size={17}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40"
                  />
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    aria-label="Filter videos by category"
                    className="w-full cursor-pointer rounded-full border border-border bg-surface-muted py-3.5 pl-11 pr-4 text-sm font-medium text-ink outline-none transition-colors duration-300 focus:border-wellness focus:ring-4 focus:ring-wellness/10 lg:rounded-2xl"
                  >
                    {categories.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort select */}
                <div className="relative min-w-0 sm:min-w-[180px] lg:min-w-[190px]">
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                    aria-label="Sort videos"
                    className="w-full cursor-pointer rounded-full border border-border bg-surface-muted py-3.5 pl-4 pr-4 text-sm font-medium text-ink outline-none transition-colors duration-300 focus:border-wellness focus:ring-4 focus:ring-wellness/10 lg:rounded-2xl"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="rating">Highest Rated</option>
                    <option value="title">Title (A–Z)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Category chips */}
            <div className="mt-4 flex flex-nowrap gap-2 overflow-x-auto border-t border-border pt-4 [-ms-overflow-style:none] [mask-image:linear-gradient(to_right,black_88%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-wrap lg:justify-center lg:gap-5 lg:overflow-visible lg:[mask-image:none]">
              {categories.map((item) => (
                <button
                  key={item.value || "all-videos"}
                  type="button"
                  onClick={() => setCategory(item.value)}
                  aria-pressed={category === item.value}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-xs font-semibold transition-all duration-300 lg:py-2 ${
                    category === item.value
                      ? "bg-black text-white shadow-sm"
                      : "border border-border bg-surface-muted text-ink/60 hover:-translate-y-0.5 hover:border-black hover:text-black"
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
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:bg-black hover:text-white"
                >
                  Search: {query}
                  <X size={13} />
                </button>
              )}
              {category && (
                <button
                  type="button"
                  onClick={() => setCategory("")}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:bg-black hover:text-white"
                >
                  {activeCategoryLabel}
                  <X size={13} />
                </button>
              )}
              {trainerFilter && (
                <button
                  type="button"
                  onClick={() => setTrainerFilter("")}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:bg-black hover:text-white"
                >
                  Trainer: {activeTrainerLabel}
                  <X size={13} />
                </button>
              )}
              {sortBy !== "featured" && (
                <button
                  type="button"
                  onClick={() => setSortBy("featured")}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:bg-black hover:text-white"
                >
                  Sort: {sortBy === "rating" ? "Highest Rated" : "Title (A–Z)"}
                  <X size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-ink/60 underline underline-offset-4 transition-colors hover:text-black"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Video cards grid */}
          {showSkeleton ? (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                <div key={item} className="overflow-hidden rounded-[2rem] border border-border bg-surface">
                  <div className="aspect-video animate-pulse bg-surface-muted" />
                  <div className="space-y-3 p-5">
                    <div className="h-5 w-3/4 animate-pulse rounded bg-surface-muted" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredVideos.length > 0 ? (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {filteredVideos.map((video, index) => {
                const videoId = video._id || video.id;
                return (
                  <div
                    key={videoId}
                    className={intro ? "video-in h-full" : "h-full"}
                    style={intro ? { animationDelay: `${Math.min(index * 50, 250)}ms` } : undefined}
                  >
                    <Link
                      href={`/videos/${videoId}`}
                      className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-gray-100 bg-white ring-1 ring-black/[0.02] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-black/10"
                    >
                      <div className="relative aspect-video overflow-hidden bg-gray-100">
                        {video.thumbnail ? (
                          <PackageImage
                            src={video.thumbnail}
                            alt={video.title}
                            variant="quarter"
                            loading={index < 8 ? "eager" : "lazy"}
                            className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gray-200 text-gray-400">
                            <Video size={36} />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent transition-opacity duration-300 group-hover:opacity-80" />

                        <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                          {formatCategory(video.category)}
                        </span>

                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-xl transition-transform duration-300 group-hover:scale-110">
                            <Play size={18} className="ml-0.5 text-black" fill="currentColor" />
                          </div>
                        </div>

                        {video.duration && video.duration !== "—" && (
                          <span className="absolute bottom-3 right-3 rounded-lg bg-black/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                            {video.duration}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-5">
                        <h3 className="line-clamp-2 text-lg font-black leading-snug text-black transition-colors">
                          {video.title}
                        </h3>

                        {video.description && (
                          <p className="mt-2 line-clamp-2 text-xs leading-5 text-gray-500">
                            {video.description}
                          </p>
                        )}

                        <div className="mt-4 flex items-center gap-3 text-xs font-semibold text-gray-500">
                          {video.rating && (
                            <span className="inline-flex items-center gap-1 text-black">
                              <Star size={13} className="fill-amber-400 text-amber-400" />
                              {Number(video.rating).toFixed(1)}
                            </span>
                          )}
                          {video.views && (
                            <span className="inline-flex items-center gap-1">
                              <Eye size={13} />
                              {video.views}
                            </span>
                          )}
                        </div>

                        <div className="mt-auto flex items-center justify-between border-t border-gray-100 pt-4">
                          <p className="line-clamp-1 text-xs font-bold text-gray-600">
                            {video.trainer || "KP WELLORA Coach"}
                          </p>
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-black">
                            Watch Now
                            <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1 text-black" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-10 rounded-[2.5rem] border border-dashed border-border bg-surface px-6 py-20 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-wellness/10 text-wellness">
                <Search size={25} />
              </div>
              <h2 className="mt-5 text-xl font-black text-ink">No videos found</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink-muted">
                Try another title, trainer, or workout category.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-6 rounded-full bg-black px-8 py-3 text-sm font-bold text-white shadow-lg transition-all hover:-translate-y-1 hover:bg-gray-800"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>
      </section>
      </main>
    </>
  );
}

export default function VideosPage() {
  return (
    <Suspense
      fallback={
        <section className="flex min-h-screen items-center justify-center bg-surface">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-ink/20 border-t-black" />
        </section>
      }
    >
      <VideosContent />
    </Suspense>
  );
}
