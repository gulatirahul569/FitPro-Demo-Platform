import { getDb } from "@/lib/db";

const plain = (value) => JSON.parse(JSON.stringify(value));

// Everything recorded under one email. Call only after the email has been verified.
export async function getMyPackage(rawEmail) {
  const email = String(rawEmail || "").trim().toLowerCase();
  if (!email) return { profile: null, leads: [], bookings: [], enrollments: [] };

  const db = await getDb();
  const profile = await db.collection("customers").findOne({ email }, { sort: { updatedAt: -1 } });
  const leads = await db
    .collection("leads")
    .find({ $or: [{ email }, { leadId: { $in: profile?.leadIds || [] } }] })
    .sort({ createdAt: -1 })
    .toArray();
  const leadIds = leads.map((l) => l.leadId);

  const [bookings, enrollments] = await Promise.all([
    db.collection("demoBookings").find({ leadId: { $in: leadIds } }).sort({ date: -1, time: -1 }).toArray(),
    db
      .collection("enrollments")
      .find({ $or: [{ customerEmail: email }, { leadId: { $in: leadIds } }] })
      .sort({ createdAt: -1 })
      .toArray(),
  ]);

  return plain({ profile, leads, bookings, enrollments });
}
