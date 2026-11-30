import { auth } from "../../../auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Users } from "lucide-react";
import { getDb } from "@/lib/db";
import { listEnrollmentsByTrainer } from "@/lib/models/enrollment";

export const metadata = { title: "My Clients" };

const STATUS_STYLE = {
  Active: "bg-green-50 text-green-700",
  Trial: "bg-yellow-50 text-yellow-700",
};

export default async function TrainerClientsPage() {
  const session = await auth();

  if (
    !session?.user ||
    (session.user.role !== "trainer" && session.user.role !== "admin")
  ) {
    redirect("/login");
  }

  const trainerId = session.user.id;
  const db = await getDb();

  // Packages this trainer runs (approved) or is being tried for (trial).
  const enrollments = await listEnrollmentsByTrainer(trainerId, ["Active", "Trial"]);

  // Customers who only had a demo session with this trainer.
  const demoRows = await db
    .collection("demoBookings")
    .aggregate([
      { $match: { trainerId, kind: { $in: ["demo", null] } } },
      { $sort: { date: -1, time: -1 } },
      {
        $group: {
          _id: "$leadId",
          customerName: { $first: "$customerName" },
          customerPhone: { $first: "$customerPhone" },
          lastDate: { $first: "$date" },
          lastStatus: { $first: "$status" },
        },
      },
      { $sort: { lastDate: -1 } },
      { $limit: 100 },
    ])
    .toArray();

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-black">My Clients</h1>

      <p className="mb-8 text-sm text-gray-500">
        Customers on a package with you, and customers who tried a demo session.
      </p>

      <h2 className="mb-3 text-lg font-semibold text-black">Packages</h2>

      {enrollments.length === 0 ? (
        <div className="mb-8 rounded-2xl border border-gray-200 bg-white py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">
            <Users size={22} className="text-gray-400" />
          </div>

          <p className="mt-4 text-sm text-gray-400">No packages yet.</p>
        </div>
      ) : (
        <div className="mb-8 space-y-3">
          {enrollments.map((enrollment) => {
            const mine = enrollment.trainerId === trainerId;

            return (
              <div
                key={enrollment.enrollmentId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5"
              >
                <div>
                  <p className="font-semibold text-black">{enrollment.customerName}</p>

                  <p className="mt-1 text-xs text-gray-500">
                    {enrollment.packageName} · {enrollment.customerPhone}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-sm">
                  <span className="text-gray-600">
                    {enrollment.sessionsUsed}
                    {enrollment.sessionsTotal ? ` / ${enrollment.sessionsTotal}` : ""} sessions
                  </span>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      STATUS_STYLE[enrollment.status] || "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {enrollment.status === "Trial" && !mine ? "Trial with you" : enrollment.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold text-black">Demo customers</h2>

      {demoRows.length === 0 ? (
        <p className="rounded-2xl border border-gray-200 bg-white py-8 text-center text-sm text-gray-400">
          No demo customers yet.
        </p>
      ) : (
        <div className="space-y-3">
          {demoRows.map((row) => (
            <div
              key={row._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5"
            >
              <div>
                <p className="font-semibold text-black">{row.customerName}</p>

                <p className="mt-1 text-xs text-gray-500">{row.customerPhone}</p>
              </div>

              <p className="text-sm text-gray-600">
                {row.lastDate} · {row.lastStatus}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-gray-400">
        Session details are under{" "}
        <Link href="/trainer/demo-bookings" className="font-medium underline">
          Demo-Bookings
        </Link>
        .
      </p>
    </div>
  );
}
