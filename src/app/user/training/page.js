import { auth } from "../../../auth";
import { redirect } from "next/navigation";
import { FEATURES } from "@/lib/features";
import { getEnrollmentsByUserId } from "@/lib/models/enrollment";
import { getPackageBySlug } from "@/lib/models/package";
import { getVideosByTrainer } from "@/lib/models/video";
import { getBookingsByUser } from "@/lib/models/booking";
import { getAllVideosForAdmin } from "@/lib/models/video";
import { formatDate } from "@/lib/models/enrollment";
import { getUniqueClientsForTrainer } from "@/lib/models/booking";
import {
  Dumbbell,
  CalendarDays,
  Clock,
  User,
  CheckCircle2,
  Hourglass,
  XCircle,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

export default async function UserTrainingPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const userId = session.user.id;
  const role = session.user.role;

  // Get all enrollments for this user
  const enrollments = await getEnrollmentsByUserId(userId);

  // Get user's bookings
  const bookings = await getBookingsByUser(userId);

  // Get all packages the user has
  const packageIds = [...new Set(
    enrollments.map((e) => e.packageSlug)
  )];
  const packages = await Promise.all(
    packageIds.map((slug) => getPackageBySlug(slug))
  );

  // Filter confirmed/completed bookings for stats
  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "confirmed"
  );
  const completedBookings = bookings.filter(
    (booking) => booking.status === "completed"
  );
  const pendingBookings = bookings.filter(
    (booking) => booking.status === "pending"
  );

  // Get trainer IDs from enrollments and bookings
  const trainerIds = [
    ...new Set([
      ...enrollments.map((e) => e.trainerId).filter(Boolean),
      ...bookings.map((b) => b.trainerId).filter(Boolean),
    ]),
  ];

  // Count total unique trainers
  const uniqueTrainers = [
    ...new Set(
      enrollments
        .filter((e) => e.trainerId)
        .map((e) => e.trainerId)
    ),
  ];

  // Count total sessions across all packages
  const totalSessions = packages.reduce((sum, pkg) => {
    const sessions = parseInt(pkg?.sessions || "0");
    return sum + sessions;
  }, 0);

  // Count sessions used (completed bookings)
  const sessionsUsed = completedBookings.length;

  // Get progress per package
  const packageProgress = await Promise.all(
    enrollments.map(async (enrollment) => {
      const pkg = await getPackageBySlug(enrollment.packageSlug);
      const sessionsTotal = parseInt(pkg?.sessions || "0");
      const sessionsUsed = enrollment.sessionsUsed || 0;
      const sessionsRemaining = Math.max(0, sessionsTotal - sessionsUsed);
      const progressPercentage = sessionsTotal > 0 ? Math.round((sessionsUsed / sessionsTotal) * 100) : 0;

      // Get trainer videos count
      const trainerVideos = await getVideosByTrainer(enrollment.trainerId || "");
      const approvedVideos = trainerVideos.filter(
        (v) => v.status === "approved"
      ).length;

      return {
        ...enrollment,
        packageName: pkg?.name || enrollment.packageSlug,
        packageSlug: enrollment.packageSlug,
        sessionsTotal,
        sessionsUsed,
        sessionsRemaining,
        progressPercentage,
        approvedVideos,
        trainerName: enrollment.trainerName,
      };
    })
  );

  // Helper to format date
  const formatDate = (date) => {
    if (!date) return "N/A";
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Status config
  const statusConfig = {
    pending: {
      label: "Pending",
      icon: Hourglass,
      className: "bg-white text-white border-white",
    },
    confirmed: {
      label: "Confirmed",
      icon: CheckCircle2,
      className: "bg-green-50 text-green-700 border-green-100",
    },
    completed: {
      label: "Completed",
      icon: CheckCircle2,
      className: "bg-blue-50 text-blue-700 border-blue-100",
    },
    cancelled: {
      label: "Cancelled",
      icon: XCircle,
      className: "bg-red-50 text-red-700 border-red-100",
    },
  };

  // Calculate total sessions used from enrollments
  const totalSessionsUsed = enrollments.reduce(
    (sum, e) => sum + (e.sessionsUsed || 0),
    0
  );

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center">
            <Dumbbell size={20} />
          </div>

          <div>
            <h1 className="text-2xl font-semibold text-black">
              My Training
            </h1>

            <p className="text-sm text-gray-500 mt-1">
              Track your trainers and training sessions.
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard
          icon={<User size={19} />}
          label="My Trainers"
          value={uniqueTrainers.length}
        />

        <StatCard
          icon={<CalendarDays size={19} />}
          label="Active Packages"
          value={enrollments.length}
        />

        <StatCard
          icon={<CheckCircle2 size={19} />}
          label="Completed Sessions"
          value={completedBookings.length}
        />
      </div>

      {/* Package Progress */}
      {!enrollments.length ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-5">
            <Dumbbell size={27} className="text-gray-500" />
          </div>

          <h2 className="text-lg font-semibold text-black">
            Your training journey starts here
          </h2>

          <p className="text-sm text-gray-500 max-w-md mx-auto mt-2 mb-6">
            You haven't enrolled in any packages yet. Browse trainers and book a
            package to get started.
          </p>

          <Link
            href="/trainers"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-black text-white text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            Find a Trainer
            <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Package Progress */}
          <div className="lg:col-span-1">
            <h2 className="text-xl font-black text-black mb-6">
              Package Progress
            </h2>

            {packageProgress.map((pkg, index) => (
              <div
                key={index}
                className="bg-white border border-gray-200 rounded-xl p-6 mb-6 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-black">
                      {pkg.packageName}
                    </h3>
                    <p className="text-sm text-gray-500">
                      Trainer: {pkg.trainerName || "Not set"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-2xl font-bold text-black">
                      {pkg.progressPercentage}%
                    </p>
                    <p className="text-xs text-gray-500">
                      {pkg.sessionsUsed} of {pkg.sessionsTotal} sessions
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-gray-200 rounded-full h-4 mb-3">
                  <div
                    className={`h-4 rounded-full bg-black transition-width duration-500 ${pkg.progressPercentage >= 100 ? "bg-green-500" : "bg-gray-300"}`}
                    style={{ width: `${pkg.progressPercentage}%` }}
                  ></div>
                </div>

                {/* Sessions info */}
                <div className="flex items-center justify-between text-sm text-gray-500">
                  <span>{pkg.sessionsUsed} sessions completed</span>
                  <span>{pkg.sessionsRemaining} sessions remaining</span>
                </div>

                {/* Videos in this package */}
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs text-gray-400 mb-2">
                    Available Videos: {pkg.approvedVideos}
                  </p>
                  <Link
                    href={`/videos?trainer=${pkg.trainerId}`}
                    className="text-xs text-black/60 hover:text-black transition-colors"
                  >
                    View all {pkg.trainerName || "trainer"} videos
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Recent Sessions / Bookings */}
          <div>
            <h2 className="text-xl font-black text-black mb-6">
              Recent Sessions
            </h2>

            {confirmedBookings.length > 0 ? (
              <div className="space-y-3">
                {confirmedBookings.map((booking) => {
                  const config =
                    statusConfig[booking.status] || statusConfig.pending;
                  const StatusIcon = config.icon;

                  return (
                    <div
                      key={booking._id.toString()}
                      className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-lg bg-gray-100 flex items-center justify-center">
                          <CalendarDays size={19} className="text-gray-600" />
                        </div>

                        <div>
                          <h3 className="text-sm font-semibold text-black">
                            {booking.trainerName}
                          </h3>

                          <p className="text-xs text-gray-500 mt-1">
                            {booking.type === "demo"
                              ? "Free Demo Session"
                              : "Training Session"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4">
                        <div className="text-sm text-gray-600">
                          <span className="font-medium text-gray-800">
                            {formatDate(booking.date)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-sm text-gray-500">
                          <Clock size={15} />
                          {booking.time}
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium ${config.className}`}
                        >
                          <StatusIcon size={13} />
                          {config.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center">
                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <CalendarDays size={21} className="text-gray-500" />
                </div>

                <h3 className="text-base font-semibold text-black">
                  No confirmed sessions
                </h3>

                <p className="text-sm text-gray-500 mt-1 mb-5">
                  Your sessions will appear here once you complete bookings.
                </p>

                <Link
                  href="/trainers"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-black text-white text-sm font-medium hover:bg-gray-800 transition-colors"
                >
                  Find a Trainer
                  <ArrowRight size={15} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <div className="flex items-center justify-between">
        <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600">
          {icon}
        </div>

        <span className="text-2xl font-semibold text-black">
          {value}
        </span>
      </div>

      <p className="text-sm text-gray-500 mt-4">
        {label}
      </p>
    </div>
  );
}
