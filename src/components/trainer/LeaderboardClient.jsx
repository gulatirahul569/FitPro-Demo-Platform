"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Medal,
  Crown,
  Loader2,
  Flame,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Award,
} from "lucide-react";

const PERIOD_LABELS = {
  week: "This Week",
  month: "This Month",
  all: "All Time",
};

const PODIUM_STYLES = {
  1: {
    card:
      "border-amber-300/80 bg-gradient-to-b from-amber-50 via-white to-amber-50/40 shadow-md shadow-amber-500/10 md:pb-8 md:pt-7",
    badge: "bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-sm",
    avatar:
      "bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950 ring-4 ring-amber-200/80",
    score: "text-amber-700",
    pill: "bg-amber-100/80 text-amber-900",
    order: "order-1 sm:col-span-2 md:col-span-1 md:order-2",
    icon: Crown,
    label: "1st Place",
  },
  2: {
    card:
      "border-slate-200 bg-gradient-to-b from-slate-50 via-white to-slate-50/50 shadow-sm md:pb-6 md:pt-6",
    badge: "bg-slate-200 text-slate-800",
    avatar: "bg-gradient-to-br from-slate-600 to-slate-800 text-white ring-4 ring-slate-200",
    score: "text-slate-900",
    pill: "bg-slate-100 text-slate-700",
    order: "order-2 md:order-1",
    icon: Medal,
    label: "2nd Place",
  },
  3: {
    card:
      "border-orange-200/90 bg-gradient-to-b from-orange-50/70 via-white to-orange-50/30 shadow-sm md:pb-6 md:pt-6",
    badge: "bg-orange-100 text-orange-900",
    avatar: "bg-gradient-to-br from-orange-500 to-amber-700 text-white ring-4 ring-orange-100",
    score: "text-orange-800",
    pill: "bg-orange-100/80 text-orange-900",
    order: "order-3 md:order-3",
    icon: Award,
    label: "3rd Place",
  },
};

function PodiumCard({ item, rank, isMe, maxPoints }) {
  const style = PODIUM_STYLES[rank];
  const Icon = style.icon;
  const pct = maxPoints > 0 ? Math.min(100, Math.round((item.points / maxPoints) * 100)) : 0;

  return (
    <div
      className={`relative flex flex-col items-center rounded-2xl border p-5 text-center transition-all duration-200 ${
        style.card
      } ${style.order} ${isMe ? "ring-2 ring-[#86bb27] ring-offset-2" : ""}`}
    >
      <div className="mb-3 flex w-full items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${style.badge}`}
        >
          <Icon className="h-3.5 w-3.5" />
          #{rank} · {style.label}
        </span>

        {isMe && (
          <span className="rounded-full bg-[#86bb27] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-950">
            You
          </span>
        )}
      </div>

      <div
        className={`flex items-center justify-center rounded-full font-bold tracking-tight ${
          rank === 1 ? "h-16 w-16 text-lg" : "h-14 w-14 text-base"
        } ${style.avatar}`}
      >
        {item.initials}
      </div>

      <h3 className="mt-3 w-full truncate text-base font-bold text-slate-900 sm:text-lg">
        {item.shortName}
      </h3>

      <div className="mt-1 flex items-baseline gap-1">
        <span className={`text-2xl font-extrabold tabular-nums sm:text-3xl ${style.score}`}>
          {item.points}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">pts</span>
      </div>

      <div className="mt-3 w-full">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              rank === 1 ? "bg-amber-500" : rank === 2 ? "bg-slate-600" : "bg-orange-500"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="mt-4 grid w-full grid-cols-3 gap-1.5 border-t border-slate-200/70 pt-3 text-center">
        <div className="rounded-lg bg-white/80 px-1.5 py-1.5">
          <p className="text-xs font-bold tabular-nums text-slate-900">{item.completedSessions}</p>
          <p className="text-[10px] font-medium text-slate-500">Total</p>
        </div>
        <div className="rounded-lg bg-white/80 px-1.5 py-1.5">
          <p className="text-xs font-bold tabular-nums text-slate-900">{item.packageSessions}</p>
          <p className="text-[10px] font-medium text-slate-500">Package</p>
        </div>
        <div className="rounded-lg bg-white/80 px-1.5 py-1.5">
          <p className="text-xs font-bold tabular-nums text-slate-900">{item.demoIntroSessions}</p>
          <p className="text-[10px] font-medium text-slate-500">Demo</p>
        </div>
      </div>
    </div>
  );
}

function RankRow({ item, isMe, maxPoints }) {
  const pct = maxPoints > 0 ? Math.min(100, Math.round((item.points / maxPoints) * 100)) : 0;

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between sm:p-4 ${
        isMe
          ? "border-[#86bb27] bg-[#f4fae8]"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular-nums ${
            isMe ? "bg-[#86bb27] text-slate-950" : "bg-slate-100 text-slate-700"
          }`}
        >
          #{item.rank}
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            isMe ? "bg-slate-900 text-[#86bb27]" : "bg-slate-800 text-white"
          }`}
        >
          {item.initials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-bold text-slate-900 sm:text-base">
              {item.shortName}
            </p>
            {isMe && (
              <span className="shrink-0 rounded-full bg-[#86bb27] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-950">
                You
              </span>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200/80 sm:w-36">
              <div
                className="h-full rounded-full bg-[#86bb27]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs text-slate-500">
              {item.packageSessions} pkg · {item.demoIntroSessions} demo
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0">
        <div className="text-left sm:text-right">
          <p className="text-xs font-medium text-slate-500">Sessions</p>
          <p className="text-sm font-semibold tabular-nums text-slate-800">
            {item.completedSessions}
          </p>
        </div>

        <div className="rounded-xl bg-slate-900 px-3 py-1.5 text-right text-white">
          <span className="text-base font-extrabold tabular-nums text-[#a3e635]">
            {item.points}
          </span>
          <span className="ml-1 text-[11px] font-medium text-slate-300">pts</span>
        </div>
      </div>
    </div>
  );
}

function LeaderboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-28 rounded-2xl bg-slate-200/80" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        <div className="h-56 rounded-2xl bg-slate-200/80" />
        <div className="h-60 rounded-2xl bg-slate-200/80" />
        <div className="h-56 rounded-2xl bg-slate-200/80" />
      </div>
      <div className="space-y-3">
        <div className="h-16 rounded-2xl bg-slate-200/70" />
        <div className="h-16 rounded-2xl bg-slate-200/70" />
        <div className="h-16 rounded-2xl bg-slate-200/70" />
      </div>
    </div>
  );
}

export default function LeaderboardClient({ currentUserId }) {
  const [period, setPeriod] = useState("week");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/trainer/leaderboard?period=${period}`);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || "Failed to load leaderboard.");
        }
        if (!ignore) {
          setData(json);
        }
      } catch (err) {
        if (!ignore) {
          console.error(err);
          setError("Unable to load leaderboard right now. Please try again.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [period]);

  const { leaderboard = [], myRank = null } = data || {};
  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);
  const maxPoints = leaderboard[0]?.points || 0;

  let gapMessage = "Complete sessions to climb the board.";
  if (myRank) {
    if (myRank.rank === 1) {
      gapMessage = "You are currently leading the board!";
    } else {
      const above = leaderboard[myRank.rank - 2];
      const diff = above ? Math.max(0, above.points - myRank.points) : 0;
      gapMessage =
        diff > 0
          ? `${diff} pt${diff === 1 ? "" : "s"} behind #${myRank.rank - 1}`
          : `Tied on points with #${myRank.rank - 1}`;
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Hero Banner & Period Controls */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 p-5 text-white shadow-lg sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#86bb27]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-10 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#a3e635]">
              <Trophy className="h-3.5 w-3.5" />
              KP WELLORA · TRAINER STANDINGS
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Trainer Leaderboard
            </h1>
            <p className="max-w-xl text-sm text-slate-300">
              Every completed session boosts your rank. Stay consistent and claim the top coach
              spot for {PERIOD_LABELS[period].toLowerCase()}.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end">
            {/* Period Switcher */}
            <div
              role="tablist"
              aria-label="Leaderboard timeframe"
              className="inline-flex w-full flex-wrap items-center gap-1 rounded-2xl border border-white/10 bg-white/10 p-1 sm:w-auto"
            >
              {Object.entries(PERIOD_LABELS).map(([key, label]) => {
                const active = period === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPeriod(key)}
                    className={`flex-1 rounded-xl px-3.5 py-2 text-xs font-bold transition-all sm:flex-none sm:text-sm ${
                      active
                        ? "bg-[#86bb27] text-slate-950 shadow-sm"
                        : "text-slate-200 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
              {loading && data && (
                <span className="px-2 text-[#a3e635]" aria-label="Refreshing">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </span>
              )}
            </div>

            {/* Scoring Rules */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1">
                <Sparkles className="h-3.5 w-3.5 text-[#a3e635]" />
                Demo / Intro: <strong className="text-white">1 pt</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                Package Session: <strong className="text-white">2 pts</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Personal Rank Spotlight */}
      {myRank && (
        <section className="rounded-2xl border border-[#86bb27]/40 bg-gradient-to-r from-[#0f172a] via-[#162336] to-[#192c17] p-4 text-white shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#86bb27] text-slate-950 shadow-sm">
                <span className="text-[10px] font-bold uppercase tracking-wider leading-none">
                  Rank
                </span>
                <span className="text-xl font-extrabold tabular-nums leading-tight">
                  #{myRank.rank}
                </span>
              </div>

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#a3e635]">
                  Your Standing · {PERIOD_LABELS[period]}
                </p>
                <h2 className="truncate text-lg font-bold text-white">{myRank.shortName}</h2>
                <p className="text-xs text-slate-300">{gapMessage}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center">
                <p className="text-base font-extrabold tabular-nums text-[#a3e635] sm:text-lg">
                  {myRank.points}
                </p>
                <p className="text-[11px] text-slate-300">Points</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center">
                <p className="text-base font-extrabold tabular-nums text-white sm:text-lg">
                  {myRank.packageSessions}
                </p>
                <p className="text-[11px] text-slate-300">Package</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center">
                <p className="text-base font-extrabold tabular-nums text-white sm:text-lg">
                  {myRank.demoIntroSessions}
                </p>
                <p className="text-[11px] text-slate-300">Demo</p>
              </div>

              <Link
                href="/trainer/sessions"
                className="col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-[#86bb27] px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-[#97cd33] sm:col-span-1 sm:ml-2 sm:text-sm"
              >
                My Sessions
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Main Content */}
      {loading && !data ? (
        <LeaderboardSkeleton />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f5d0] text-[#46670f]">
            <Trophy className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            No completed sessions yet for {PERIOD_LABELS[period]}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Once trainers complete sessions in this timeframe, rankings and points will appear here
            automatically.
          </p>
          <Link
            href="/trainer/sessions"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Go to Sessions
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top 3 Championship Podium */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
                <Crown className="h-5 w-5 text-amber-500" />
                Top Performers
              </h2>
              <span className="text-xs font-medium text-slate-500">
                {leaderboard.length} trainer{leaderboard.length === 1 ? "" : "s"} ranked
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 md:items-end">
              {top3.map((item, idx) => (
                <PodiumCard
                  key={item.trainerId}
                  item={item}
                  rank={idx + 1}
                  isMe={item.trainerId === currentUserId}
                  maxPoints={maxPoints}
                />
              ))}
            </div>
          </section>

          {/* Remaining Standings */}
          {rest.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
                  <CheckCircle2 className="h-5 w-5 text-[#6a941e]" />
                  All Rankings
                </h2>
                <span className="text-xs text-slate-500">Ranks #4 – #{leaderboard.length}</span>
              </div>

              <div className="space-y-2.5">
                {rest.map((item) => (
                  <RankRow
                    key={item.trainerId}
                    item={item}
                    isMe={item.trainerId === currentUserId}
                    maxPoints={maxPoints}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
