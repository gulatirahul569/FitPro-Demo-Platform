"use client";

import { useEffect, useState } from "react";
import {
  Trophy,
  Medal,
  Crown,
  Loader2,
  Info,
  Flame,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

const PERIOD_LABELS = {
  week: "This Week",
  month: "This Month",
  all: "All Time",
};

const PODIUM_CONFIG = {
  1: {
    gradient: "from-yellow-400 via-amber-400 to-orange-400",
    bg: "bg-gradient-to-b from-yellow-50 to-amber-50",
    ring: "ring-yellow-400",
    text: "text-yellow-700",
    icon: <Crown size={36} className="text-yellow-500 drop-shadow-md" />,
    height: "h-52",
    avatarSize: "h-20 w-20",
    fontSize: "text-xl",
    pointsSize: "text-3xl",
  },
  2: {
    gradient: "from-slate-300 via-slate-400 to-slate-500",
    bg: "bg-gradient-to-b from-slate-50 to-gray-50",
    ring: "ring-slate-300",
    text: "text-slate-700",
    icon: <Medal size={28} className="text-slate-400 drop-shadow-md" />,
    height: "h-44",
    avatarSize: "h-16 w-16",
    fontSize: "text-base",
    pointsSize: "text-2xl",
  },
  3: {
    gradient: "from-orange-300 via-orange-400 to-orange-500",
    bg: "bg-gradient-to-b from-orange-50 to-amber-50",
    ring: "ring-orange-300",
    text: "text-orange-700",
    icon: <Medal size={28} className="text-orange-400 drop-shadow-md" />,
    height: "h-40",
    avatarSize: "h-16 w-16",
    fontSize: "text-base",
    pointsSize: "text-2xl",
  },
};

export default function LeaderboardClient({ currentUserId }) {
  const [period, setPeriod] = useState("week");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/trainer/leaderboard?period=${period}`);
        const json = await res.json();
        setData(json);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [period]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[500px] flex-col items-center justify-center gap-4">
        <div className="relative">
          <div className="h-16 w-16 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <Trophy size={24} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-600" />
        </div>
        <p className="text-sm font-medium text-gray-500">Loading leaderboard...</p>
      </div>
    );
  }

  const { leaderboard = [], myRank = null } = data || {};
  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-2xl sm:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-yellow-500/20 blur-3xl" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 shadow-lg shadow-orange-500/30">
              <Trophy size={28} className="text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                Who&apos;s on top?
              </h1>
              <p className="mt-1 text-sm font-medium text-slate-300">
                Compete with fellow trainers and climb the ranks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur-sm">
            <Info size={16} className="text-blue-300" />
            <div className="text-xs font-bold">
              <span className="text-yellow-300">Demo/Intro: 1 pt</span>
              <span className="mx-1 text-slate-400">·</span>
              <span className="text-orange-300">Package: 2 pts</span>
            </div>
          </div>
        </div>
      </div>

      {/* Period Filter */}
      <div className="flex justify-center">
        <div className="inline-flex gap-1 rounded-2xl bg-gray-100 p-1.5 shadow-inner">
          {["week", "month", "all"].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`rounded-xl px-6 py-2.5 text-sm font-bold transition-all duration-200 ${
                period === p
                  ? "bg-white text-black shadow-md"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
      </div>

      {leaderboard.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-200 bg-gray-50 p-16 text-center">
          <Trophy size={48} className="mx-auto text-gray-300" />
          <h3 className="mt-4 text-lg font-bold text-gray-900">No rankings yet</h3>
          <p className="mt-1 text-sm text-gray-500">
            Complete sessions to start earning leaderboard points.
          </p>
        </div>
      ) : (
        <>
          {/* Podium */}
          <div className="relative mx-auto grid max-w-3xl grid-cols-3 items-end gap-3 px-4 pt-12 sm:gap-6">
            <div className="absolute left-1/2 top-0 -translate-x-1/2">
              <Sparkles size={24} className="text-yellow-400" />
            </div>
            <PodiumCard item={top3[1]} rank={2} />
            <PodiumCard item={top3[0]} rank={1} isLarge />
            <PodiumCard item={top3[2]} rank={3} />
          </div>

          {/* Top Rankings List */}
          {rest.length > 0 && (
            <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-lg">
              <div className="border-b border-gray-100 bg-gray-50 px-6 py-4">
                <h2 className="text-sm font-black uppercase tracking-widest text-gray-400">
                  Top Rankings
                </h2>
              </div>
              <div className="divide-y divide-gray-50">
                {rest.map((item) => (
                  <RankRow
                    key={item.trainerId}
                    item={item}
                    isMe={item.trainerId === currentUserId}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Keep Going Card */}
          {myRank && (
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 p-6 text-white shadow-2xl shadow-blue-500/30 sm:p-8">
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
              <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-yellow-400/20 blur-2xl" />

              <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 text-2xl font-black backdrop-blur-sm ring-4 ring-white/30">
                    #{myRank.rank}
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
                      Your Current Rank
                    </p>
                    <p className="mt-0.5 text-xl font-black sm:text-2xl">
                      Keep Going, {myRank.shortName}!{" "}
                      <Flame size={22} className="inline-block text-orange-300" />
                    </p>
                    <p className="mt-1 text-xs text-blue-200">
                      {myRank.completedSessions} sessions completed ·{" "}
                      {myRank.packageSessions} package · {myRank.demoIntroSessions} demo
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black">{myRank.points}</span>
                    <span className="text-lg font-bold text-blue-200">pts</span>
                  </div>
                  <Link
                    href="/trainer/sessions"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-xs font-bold backdrop-blur-sm transition hover:bg-white/30"
                  >
                    View Sessions <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function PodiumCard({ item, rank, isLarge = false }) {
  if (!item) {
    return <div className="flex-1" />;
  }

  const c = PODIUM_CONFIG[rank];

  return (
    <div
      className={`group relative flex flex-col items-center justify-end rounded-3xl ${c.bg} p-4 text-center transition-all duration-300 hover:-translate-y-2 sm:p-6 ${c.height} ${
        isLarge
          ? "z-10 shadow-2xl ring-2 ring-yellow-300 scale-105"
          : "shadow-lg"
      }`}
    >
      {/* Glow effect */}
      <div
        className={`absolute inset-0 rounded-3xl bg-gradient-to-t ${c.gradient} opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-20`}
      />

      <div className="relative flex flex-col items-center">
        {/* Crown/Medal icon */}
        <div className="mb-2">{c.icon}</div>

        {/* Avatar circle */}
        <div
          className={`mb-3 flex items-center justify-center rounded-full bg-white text-lg font-black shadow-lg ring-4 ring-offset-2 ${c.avatarSize} ${c.ring}`}
        >
          {item.initials}
        </div>

        {/* Name */}
        <p
          className={`line-clamp-1 font-black text-gray-900 ${c.fontSize}`}
        >
          {item.shortName}
        </p>

        {/* Points */}
        <div className="mt-1 flex items-baseline gap-1">
          <span className={`font-black text-gray-900 ${c.pointsSize}`}>
            {item.points}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
            pts
          </span>
        </div>

        {/* Sessions count */}
        <p className="mt-0.5 text-[10px] font-bold text-gray-400">
          {item.completedSessions} sessions
        </p>

        {/* Rank badge */}
        <div
          className={`absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br ${c.gradient} text-sm font-black text-white shadow-lg`}
        >
          #{rank}
        </div>
      </div>
    </div>
  );
}

function RankRow({ item, isMe }) {
  return (
    <div
      className={`flex items-center justify-between px-6 py-4 transition-all duration-200 hover:bg-gray-50 ${
        isMe ? "bg-blue-50/50 border-l-4 border-blue-600" : ""
      }`}
    >
      <div className="flex items-center gap-4 sm:gap-6">
        <span className="w-8 text-center text-lg font-black text-gray-300">
          {item.rank}
        </span>
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 text-xs font-black text-gray-600 shadow-inner">
            {item.initials}
          </div>
          <div>
            <p className="text-sm font-black text-gray-900 sm:text-base">
              {item.shortName}
              {isMe && (
                <span className="ml-2 inline-flex items-center rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  YOU
                </span>
              )}
            </p>
            <p className="text-[10px] font-bold text-gray-400 sm:text-xs">
              {item.packageSessions} package · {item.demoIntroSessions} demo/intro
            </p>
          </div>
        </div>
      </div>
      <div className="text-right">
        <p className="text-lg font-black text-gray-900 sm:text-xl">
          {item.points}
          <span className="ml-1 text-xs font-bold text-gray-400">pts</span>
        </p>
      </div>
    </div>
  );
}
