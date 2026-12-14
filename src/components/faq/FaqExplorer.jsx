"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search, Sparkles, X } from "lucide-react";

export default function FaqExplorer({ groups = [] }) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return groups
      .filter((group) => activeCategory === "all" || group.id === activeCategory)
      .map((group) => {
        if (!normalizedQuery) return group;
        const matchedItems = group.items.filter(
          (item) =>
            item.q.toLowerCase().includes(normalizedQuery) ||
            item.a.toLowerCase().includes(normalizedQuery) ||
            group.title.toLowerCase().includes(normalizedQuery)
        );
        return { ...group, items: matchedItems };
      })
      .filter((group) => group.items.length > 0);
  }, [groups, activeCategory, normalizedQuery]);

  const totalVisible = useMemo(
    () => filteredGroups.reduce((sum, g) => sum + g.items.length, 0),
    [filteredGroups]
  );

  return (
    <div className="mx-auto max-w-full px-6 py-12 md:px-12 md:py-16">
      {/* Search + Category Pills Card */}
      <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions (e.g., next day, refund, Aadhaar, trainer, payment)..."
              aria-label="Search frequently asked questions"
              className="w-full rounded-2xl border border-border bg-surface-muted py-3 pl-11 pr-10 text-sm text-ink outline-none transition focus:border-wellness focus:ring-4 focus:ring-wellness/10"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted transition hover:bg-border/50 hover:text-ink"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <p className="shrink-0 text-xs font-semibold text-ink-muted">
            Showing{" "}
            <span className="font-bold text-ink">{totalVisible}</span>{" "}
            {totalVisible === 1 ? "answer" : "answers"}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            aria-pressed={activeCategory === "all"}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeCategory === "all"
                ? "bg-ink text-white shadow-sm"
                : "border border-border bg-surface-muted text-ink-muted hover:border-ink/40 hover:text-ink"
            }`}
          >
            All Topics
          </button>

          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => setActiveCategory(group.id)}
              aria-pressed={activeCategory === group.id}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                activeCategory === group.id
                  ? "bg-wellness text-white shadow-sm"
                  : "border border-border bg-surface-muted text-ink-muted hover:border-wellness/50 hover:text-ink"
              }`}
            >
              {group.title}
            </button>
          ))}
        </div>
      </div>

      {/* Questions List */}
      {filteredGroups.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-border bg-surface p-10 text-center">
          <p className="text-base font-bold text-ink">
            No matching questions found
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Try clearing your search or reach out directly to our coordination team.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCategory("all");
              }}
              className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold text-ink transition hover:border-ink"
            >
              Reset filters
            </button>
            <Link
              href="/contact"
              className="rounded-full bg-wellness px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-wellness-dark"
            >
              Contact Support
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-10 space-y-10">
          {filteredGroups.map((group) => (
            <section key={group.id} aria-labelledby={`faq-heading-${group.id}`}>
              <div className="mb-4 flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-wellness/10 text-wellness">
                  <Sparkles size={14} />
                </span>
                <h2
                  id={`faq-heading-${group.id}`}
                  className="text-sm font-extrabold uppercase tracking-[0.14em] text-ink"
                >
                  {group.title}
                </h2>
              </div>

              <div className="space-y-3">
                {group.items.map((item) => (
                  <details
                    key={item.q}
                    className="group rounded-2xl border border-border bg-surface transition-all duration-200 hover:border-wellness/50 open:border-wellness open:shadow-sm"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-sm font-bold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-wellness sm:px-6 sm:py-5 sm:text-base [&::-webkit-details-marker]:hidden">
                      <span>{item.q}</span>

                      <span
                        aria-hidden="true"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink-muted transition-all duration-200 group-hover:text-wellness group-open:rotate-180 group-open:bg-wellness/10 group-open:text-wellness"
                      >
                        <ChevronDown size={16} />
                      </span>
                    </summary>

                    <div className="border-t border-border/60 px-5 pb-5 pt-4 text-sm leading-7 text-ink-muted sm:px-6">
                      {item.a}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
