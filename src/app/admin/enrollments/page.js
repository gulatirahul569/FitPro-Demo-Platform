import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/adminAuth";
import { listEnrollments } from "@/lib/models/enrollment";
import { ENROLLMENT_STATUSES } from "@/lib/enrollmentRules";
import StatusBadge from "@/components/sales/StatusBadge";
import { fmtDate } from "@/components/sales/format";

export const metadata = { title: "Customer Packages" };
export const dynamic = "force-dynamic";

export default async function AdminEnrollmentsPage({ searchParams }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  const params = await searchParams;
  const status = typeof params?.status === "string" ? params.status : "";

  const enrollments = await listEnrollments({ status, limit: 200 });

  const chip = (active) =>
    `rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
      active
        ? "border-black bg-black text-white"
        : "border-gray-200 bg-white text-gray-600 hover:border-black/30"
    }`;

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-black">Customer Packages</h1>

      <p className="mb-6 text-sm text-gray-500">
        {enrollments.length} package{enrollments.length === 1 ? "" : "s"}
      </p>

      <div className="mb-6 flex flex-wrap gap-2">
        <Link href="/admin/enrollments" className={chip(!status)}>
          All
        </Link>

        {ENROLLMENT_STATUSES.map((s) => (
          <Link key={s} href={`/admin/enrollments?status=${encodeURIComponent(s)}`} className={chip(status === s)}>
            {s}
          </Link>
        ))}
      </div>

      {enrollments.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-14 text-center text-sm text-gray-400">
          No packages found.
        </div>
      ) : (
        <div className="space-y-3">
          {enrollments.map((e) => (
            <div key={e.enrollmentId} className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-black">{e.customerName}</p>

                  <p className="mt-1 text-xs text-gray-500">
                    {e.enrollmentId} ·{" "}
                    <Link href={`/sales/leads/${e.leadId}`} className="font-medium underline">
                      Lead {e.leadId}
                    </Link>{" "}
                    · started {fmtDate(e.createdAt)}
                  </p>
                </div>

                <StatusBadge status={e.status} />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-gray-600 sm:grid-cols-4">
                <p>{e.packageName}</p>

                <p>
                  Trainer: <span className="font-medium text-black">{e.trainerName || "—"}</span>
                </p>

                <p>
                  Sessions:{" "}
                  <span className="font-medium text-black">
                    {e.sessionsUsed}
                    {e.sessionsTotal ? ` / ${e.sessionsTotal}` : ""}
                  </span>
                </p>

                <p>
                  Trainers rejected:{" "}
                  <span className="font-medium text-black">
                    {(e.attempts || []).filter((a) => a.status === "Rejected").length} / {e.maxAttempts}
                  </span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
