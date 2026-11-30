import Link from "next/link";
import { redirect } from "next/navigation";
import { IndianRupee, Undo2, TrendingUp } from "lucide-react";
import { requireAdmin } from "@/lib/adminAuth";
import { getDb } from "@/lib/db";
import { getRevenueSummary, rupees } from "@/lib/models/revenue";
import { fmtDateTime } from "@/components/sales/format";

export const metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  const db = await getDb();

  const [summary, recent, refunds] = await Promise.all([
    getRevenueSummary(),
    db
      .collection("leads")
      .find({ paymentStatus: "paid" })
      .sort({ paidAt: -1 })
      .limit(50)
      .project({
        leadId: 1,
        name: 1,
        packageName: 1,
        amount: 1,
        paidAt: 1,
        razorpayPaymentId: 1,
        enrollmentId: 1,
      })
      .toArray(),
    db
      .collection("enrollments")
      .find({ "refund.status": "Processed" })
      .project({ leadId: 1, "refund.amount": 1 })
      .toArray(),
  ]);

  const refundedByLead = new Map(refunds.map((r) => [r.leadId, r.refund?.amount || 0]));

  const cards = [
    { label: "Collected (paid)", value: rupees(summary.paid), note: `${summary.paidCount} payments`, icon: IndianRupee, color: "text-green-600" },
    { label: "Refunded", value: rupees(summary.refunded), note: `${summary.refundedCount} refunds`, icon: Undo2, color: "text-red-500" },
    { label: "Net revenue", value: rupees(summary.net), note: "Paid minus refunds", icon: TrendingUp, color: "text-blue-600" },
  ];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-black">Payments</h1>

      <p className="mb-8 text-sm text-gray-500">
        Real payments confirmed by Razorpay, and the refunds sent back.
      </p>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div key={card.label} className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
                <Icon size={20} className={card.color} />
              </div>

              <p className="text-2xl font-bold text-black">{card.value}</p>
              <p className="text-sm text-gray-500">{card.label}</p>
              <p className="mt-1 text-xs text-gray-400">{card.note}</p>
            </div>
          );
        })}
      </div>

      <div className="mb-8 overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="font-semibold text-black">Revenue by package</h2>
        </div>

        {summary.byPackage.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-400">No payments yet.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {summary.byPackage.map((row) => (
              <div key={row.name} className="flex items-center justify-between px-6 py-3 text-sm">
                <p className="font-medium text-black">
                  {row.name} <span className="font-normal text-gray-500">· {row.count} sold</span>
                </p>

                <p className="font-semibold text-black">{rupees(row.total)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="font-semibold text-black">Recent payments</h2>
        </div>

        {recent.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-400">No payments yet.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {recent.map((p) => {
              const refunded = refundedByLead.get(p.leadId);

              return (
                <div key={p.leadId} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-sm">
                  <div>
                    <p className="font-medium text-black">
                      {p.name} <span className="font-normal text-gray-500">· {p.packageName}</span>
                    </p>

                    <p className="mt-0.5 text-xs text-gray-500">
                      <Link href={`/sales/leads/${p.leadId}`} className="underline">
                        {p.leadId}
                      </Link>{" "}
                      · {fmtDateTime(p.paidAt)} · {p.razorpayPaymentId}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-semibold text-black">{rupees(p.amount)}</p>

                    {refunded ? (
                      <p className="text-xs font-medium text-red-600">Refunded {rupees(refunded)}</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
