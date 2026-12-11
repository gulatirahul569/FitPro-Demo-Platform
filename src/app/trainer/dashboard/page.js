import { Suspense } from "react";
import { auth } from "../../../auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { listEnrollmentsByTrainer } from "@/lib/models/enrollment";
import {
  getReviewsByTrainer,
  getTrainerRatingSummary,
} from "@/lib/models/review";
import { getDb } from "@/lib/db";
import { parseSlotIST } from "@/lib/pipelineRules";
import { getTrainerLeaderboardData } from "@/lib/models/leaderboard";
import StarRating from "@/components/ui/StarRating";
import {
  Users,
  Calendar,
  Wallet,
  Star,
  Video,
  Clock,
  ArrowRight,
  Trophy,
} from "lucide-react";

export default async function TrainerDashboardPage() {
  const session = await auth();

  if (
    !session?.user ||
    (session.user.role !== "trainer" && session.user.role !== "admin")
  ) {
    redirect("/login");
  }

  const firstName = session.user.name?.split(" ")[0];
  const db = await getDb();

  const FINAL = ["Completed", "Cancelled", "No Show", "Declined by Trainer"];
  const WAITING = ["Waiting for Trainer", "Waiting for Customer", "Pending Payment", "Rescheduled"];

  const [enrollments, myBookings, allReviews, ratingSummary] =
    await Promise.all([
      listEnrollmentsByTrainer(session.user.id, ["Active"]),
      db
        .collection("demoBookings")
        .find({ trainerId: session.user.id })
        .project({
          bookingId: 1,
          customerName: 1,
          address: 1,
          status: 1,
          date: 1,
          time: 1,
        })
        .toArray(),
      getReviewsByTrainer(session.user.id),
      getTrainerRatingSummary(session.user.id),
    ]);

  const demoBookings = myBookings
    .filter((b) => !FINAL.includes(b.status))
    .sort((a, b) => {
      const cmp = String(a.date || "").localeCompare(String(b.date || ""));
      return cmp !== 0 ? cmp : String(a.time || "").localeCompare(String(b.time || ""));
    })
    .slice(0, 5);

  const nowMs = new Date().getTime();

  const needsResponse = myBookings.filter((b) => WAITING.includes(b.status)).length;

  const upcomingCount = myBookings.filter((b) => {
    if (b.status !== "Confirmed") return false;
    const slot = parseSlotIST(b.date, b.time);
    return slot && slot.getTime() > nowMs;
  }).length;

  const completedSessions = myBookings.filter((b) => b.status === "Completed").length;

  const stats = [
    {
      label: "Active Clients",
      value: enrollments.length,
      icon: Users,
      iconColor: "text-blue-600",
      change: `${enrollments.length} running package${
        enrollments.length !== 1 ? "s" : ""
      }`,
    },
    {
      label: "Needs Your Response",
      value: needsResponse,
      icon: Clock,
      iconColor: "text-orange-500",
      change: needsResponse > 0 ? "Accept, decline or reschedule" : "All caught up",
    },
    {
      label: "Upcoming Sessions",
      value: upcomingCount,
      icon: Calendar,
      iconColor: "text-purple-600",
      change: `${completedSessions} completed so far`,
    },
    {
      label: "Average Rating",
      value: ratingSummary.averageRating ?? "—",
      icon: Star,
      iconColor: "text-yellow-500",
      change: `${ratingSummary.totalReviews} review${
        ratingSummary.totalReviews !== 1 ? "s" : ""
      }`,
    },
  ];

  const recentReviews = allReviews.slice(0, 3).map((r) => ({
    client: r.userName,
    rating: r.rating,
    comment: r.comment,
  }));

  const quickActions = [
    {
      label: "Upload Video",
      href: "/trainer/videos",
      icon: Video,
      iconColor: "text-red-500",
    },
    {
      label: "View Schedule",
      href: "/trainer/schedule",
      icon: Clock,
      iconColor: "text-blue-500",
    },
    {
      label: "Manage Clients",
      href: "/trainer/clients",
      icon: Users,
      iconColor: "text-purple-500",
    },
  ];

  return (
    <div>
      {/* Profile summary */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black text-xl font-bold text-white">
            {firstName?.charAt(0)?.toUpperCase()}
          </div>

          <div>
            <h1 className="text-2xl font-bold text-black">
              Welcome back, {firstName}
            </h1>

            <p className="text-sm text-gray-500">
              Here&apos;s what&apos;s happening with your training business.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {quickActions.map((action) => {
            const Icon = action.icon;

            return (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-black transition-colors hover:border-black"
              >
                <Icon size={16} className={action.iconColor} />
                <span className="hidden sm:inline">{action.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Stat cards */}
      <div className="mb-8 grid grid-cols-2 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-gray-200 bg-white p-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
                  <Icon size={20} className={stat.iconColor} />
                </div>
              </div>

              <p className="text-2xl font-bold text-black">{stat.value}</p>

              <p className="mb-1 text-sm text-gray-500">{stat.label}</p>

              <p className="text-xs text-gray-400">{stat.change}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Leaderboard widget (streamed independently) */}
        <Suspense
          fallback={
            <div className="h-24 animate-pulse rounded-2xl border border-blue-100 bg-blue-50/40 lg:col-span-3" />
          }
        >
          <WeeklyLeaderboardBanner trainerId={session.user.id} />
        </Suspense>

        {/* Active packages */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-black">
              Active Packages
            </h2>

            <Link
              href="/trainer/clients"
              className="flex items-center gap-1 text-sm font-medium text-gray-500 transition-colors hover:text-black"
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {enrollments.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">
              No active packages yet.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-gray-100">
              {enrollments.slice(0, 4).map((enrollment) => (
                <div
                  key={enrollment.enrollmentId}
                  className="flex items-center justify-between py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-black">
                      {enrollment.customerName}
                    </p>

                    <p className="text-xs text-gray-500">
                      {enrollment.packageName}
                    </p>
                  </div>

                  <p className="text-sm text-gray-700">
                    {enrollment.sessionsUsed}
                    {enrollment.sessionsTotal ? ` / ${enrollment.sessionsTotal}` : ""} sessions
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent reviews */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-black">
              Recent Reviews
            </h2>

            <Link
              href="/trainer/reviews"
              className="flex items-center gap-1 text-sm font-medium text-gray-500 transition-colors hover:text-black"
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {recentReviews.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">
              No reviews yet.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {recentReviews.map((review, i) => (
                <div
                  key={i}
                  className="border-b border-gray-100 pb-4 last:border-0 last:pb-0"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-sm font-medium text-black">
                      {review.client}
                    </p>

                    <StarRating rating={review.rating} size={12} />
                  </div>

                  <p className="text-xs leading-relaxed text-gray-500">
                    {review.comment}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Demo requests */}
      <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-black">
            Sessions Needing Attention
          </h2>

          <Link
            href="/trainer/sessions"
            className="flex items-center gap-1 text-sm font-medium text-gray-500 transition-colors hover:text-black"
          >
            View all <ArrowRight size={14} />
          </Link>
        </div>

        {demoBookings.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">
            Nothing needs your attention right now.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-gray-100">
            {demoBookings.map((booking) => (
              <div
                key={booking.bookingId}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-black">
                    {booking.customerName}
                  </p>

                  <p className="mt-0.5 text-xs text-gray-500">
                    {booking.date} · {booking.time}
                  </p>

                  {booking.address && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-gray-400">
                      {booking.address}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      booking.status === "Confirmed"
                        ? "bg-green-50 text-green-700"
                        : booking.status === "Completed"
                        ? "bg-teal-50 text-teal-700"
                        : booking.status === "Cancelled" ||
                          booking.status === "No Show"
                        ? "bg-gray-100 text-gray-500"
                        : "bg-yellow-50 text-yellow-700"
                    }`}
                  >
                    {booking.status}
                  </span>

                  <Link
                    href={`/trainer/demo-bookings`}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:border-black"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

async function WeeklyLeaderboardBanner({ trainerId }) {
  const leaderboardData = await getTrainerLeaderboardData(trainerId, "week");
  const myRank = leaderboardData.myRank;

  return (
    <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-6 lg:col-span-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
            <Trophy size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-blue-900">Weekly Leaderboard</h2>
            <p className="text-xs text-blue-700/70">
              {myRank
                ? `You are ranked #${myRank.rank} with ${myRank.points} pts this week!`
                : "Complete sessions to start earning leaderboard points."}
            </p>
          </div>
        </div>
        <Link
          href="/trainer/leaderboard"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white transition-all hover:bg-blue-700"
        >
          View Full Leaderboard <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}