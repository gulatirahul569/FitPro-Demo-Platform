import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/adminAuth";
import { getDb } from "@/lib/db";
import { listEnrollments } from "@/lib/models/enrollment";
import { rupees } from "@/lib/models/revenue";
import RefundActions from "@/components/admin/RefundActions";
import { fmtDateTime } from "@/components/sales/format";

export const metadata = { title: "Refunds" };
export const dynamic = "force-dynamic";

export default async function AdminRefundsPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  const [queue, done] = await Promise.all([
    listEnrollments({ status: "Refund Review", limit: 100 }),
    listEnrollments({ status: "Refunded", limit: 20 }),
  ]);

  // What each customer actually paid (always read from the lead).
  const db = await getDb();
  const leadIds = [...queue, ...done].map((e) => e.leadId);

  const leads = await db
    .collection("leads")
    .find({ leadId: { $in: leadIds } })
    .project({ leadId: 1, amount: 1, razorpayPaymentId: 1, phone: 1 })
    .toArray();

  const leadMap = new Map(leads.map((l) => [l.leadId, l]));

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-black">Refunds</h1>

      <p className="mb-8 text-sm text-gray-500">
        Packages waiting for a refund decision. Refund the customer, or give them another trainer
        attempt.
      </p>

      {queue.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-14 text-center text-sm text-gray-400">
          Nothing waiting for a decision.
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((enrollment) => {
            const lead = leadMap.get(enrollment.leadId);
            const paidRupees = Math.round((lead?.amount || 0)) / 100;
            const rejected = (enrollment.attempts || []).filter((a) => a.status === "Rejected");

            return (
              <div key={enrollment.enrollmentId} className="rounded-2xl border border-gray-200 bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-black">{enrollment.customerName}</p>

                    <p className="mt-1 text-xs text-gray-500">
                      {enrollment.packageName} · {enrollment.customerPhone} ·{" "}
                      <Link href={`/sales/leads/${enrollment.leadId}`} className="font-medium underline">
                        Lead {enrollment.leadId}
                      </Link>
                    </p>
                  </div>

                  <p className="text-sm font-semibold text-black">Paid {rupees(lead?.amount)}</p>
                </div>

                <div className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
                  <p>
                    <span className="font-medium">Why:</span> {enrollment.refund?.reason || "—"}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Sessions used: {enrollment.sessionsUsed}
                    {enrollment.sessionsTotal ? ` / ${enrollment.sessionsTotal}` : ""} · Requested{" "}
                    {fmtDateTime(enrollment.refund?.requestedAt)}
                  </p>

                  {rejected.length > 0 && (
                    <ul className="mt-3 space-y-1 text-xs text-gray-600">
                      {rejected.map((a) => (
                        <li key={a.bookingId}>
                          Trainer {a.number}: {a.trainerName || a.trainerId}
                          {a.reason ? ` — “${a.reason}”` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {enrollment.refund?.status === "Failed" && (
                  <p className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                    The last refund attempt failed: {enrollment.refund.error}
                  </p>
                )}

                {lead?.razorpayPaymentId ? (
                  <RefundActions
                    enrollmentId={enrollment.enrollmentId}
                    paidRupees={paidRupees}
                    refundStatus={enrollment.refund?.status}
                  />
                ) : (
                  <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    No online payment is recorded for this lead, so it cannot be refunded here.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {done.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-3 text-lg font-semibold text-black">Recently refunded</h2>

          <div className="space-y-2">
            {done.map((enrollment) => (
              <div
                key={enrollment.enrollmentId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm"
              >
                <p className="font-medium text-black">
                  {enrollment.customerName}{" "}
                  <span className="font-normal text-gray-500">· {enrollment.packageName}</span>
                </p>

                <p className="text-gray-600">
                  {rupees(enrollment.refund?.amount)} · {fmtDateTime(enrollment.refund?.processedAt)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
