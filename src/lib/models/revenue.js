import { getDb } from "@/lib/db";

// Revenue comes from what customers actually paid (the lead), never from bookings or
// from trainer prices. All amounts are in paise (1 rupee = 100 paise).
//   paid      = confirmed online payments
//   refunded  = refunds that the payment gateway accepted
//   net       = paid - refunded
export async function getRevenueSummary() {
  const db = await getDb();

  const [paidRows, refundRows, byPackage] = await Promise.all([
    db
      .collection("leads")
      .aggregate([
        { $match: { paymentStatus: "paid" } },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ])
      .toArray(),

    db
      .collection("enrollments")
      .aggregate([
        { $match: { "refund.status": "Processed" } },
        { $group: { _id: null, total: { $sum: "$refund.amount" }, count: { $sum: 1 } } },
      ])
      .toArray(),

    db
      .collection("leads")
      .aggregate([
        { $match: { paymentStatus: "paid" } },
        {
          $group: {
            _id: { slug: "$packageSlug", name: "$packageName" },
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
      ])
      .toArray(),
  ]);

  const paid = paidRows[0]?.total || 0;
  const refunded = refundRows[0]?.total || 0;

  return {
    paid,
    paidCount: paidRows[0]?.count || 0,
    refunded,
    refundedCount: refundRows[0]?.count || 0,
    net: paid - refunded,
    byPackage: byPackage.map((row) => ({
      name: row._id?.name || row._id?.slug || "Package",
      total: row.total,
      count: row.count,
    })),
  };
}

export const rupees = (paise) =>
  `₹${((Number(paise) || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
