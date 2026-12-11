import { randomBytes } from "crypto";
import { getDb } from "@/lib/db";
import { calculatePayout } from "@/lib/payoutRules";
import { getTrainerProfile } from "@/lib/models/trainerProfile";
import { writeAuditLog } from "@/lib/models/auditLog";

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("payouts");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ payoutId: 1 }, { unique: true, sparse: true });
      await col.createIndex({ bookingId: 1 }, { unique: true, sparse: true });
      await col.createIndex({ trainerId: 1, monthKey: 1 }, { unique: true, sparse: true });
      await col.createIndex({ trainerId: 1, status: 1 });
    } catch (error) {
      console.error("Payout index creation failed:", error);
    }
  }

  return col;
}

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

export async function createSessionPayoutIfEligible({ booking, previousStatus }) {
  if (!booking || booking.status !== "Completed" || previousStatus === "Completed") {
    return null;
  }
  if (!booking.trainerId || !["intro", "package-session"].includes(booking.kind)) {
    return null;
  }

  const col = await getCol();
  const existing = await col.findOne({ bookingId: booking.bookingId });
  if (existing) return plain(existing);

  const trainer = await getTrainerProfile(booking.trainerId);
  const amount = calculatePayout(booking, trainer);
  if (amount <= 0) return null;

  const now = new Date();
  const doc = {
    payoutId: `PO-SESS-${randomBytes(3).toString("hex").toUpperCase()}`,
    type: "session",
    trainerId: String(booking.trainerId),
    bookingId: booking.bookingId,
    leadId: booking.leadId || "",
    amount,
    status: "due", // due | paid | void
    createdAt: now,
    updatedAt: now,
  };

  try {
    await col.insertOne(doc);
    return plain(doc);
  } catch (err) {
    if (err?.code === 11000) {
      return plain(await col.findOne({ bookingId: booking.bookingId }));
    }
    throw err;
  }
}

export async function listTrainerPayouts(trainerId) {
  const col = await getCol();
  const items = await col.find({ trainerId: String(trainerId) }).sort({ createdAt: -1 }).toArray();
  return items.map(plain);
}

export async function listAllPayouts() {
  const col = await getCol();
  const items = await col.find({}).sort({ createdAt: -1 }).limit(300).toArray();
  return items.map(plain);
}

export async function markPayoutPaid(payoutId, admin) {
  const col = await getCol();
  const now = new Date();
  const updated = await col.findOneAndUpdate(
    { payoutId: String(payoutId) },
    { $set: { status: "paid", paidAt: now, paidBy: admin.id, updatedAt: now } },
    { returnDocument: "after" }
  );
  if (updated) {
    await writeAuditLog({
      actor: admin,
      action: "payout.paid",
      targetType: "payout",
      targetId: payoutId,
      meta: { amount: updated.amount, trainerId: updated.trainerId },
    });
  }
  return plain(updated);
}

export async function voidPayout(payoutId, { reason, admin }) {
  const col = await getCol();
  const now = new Date();
  const updated = await col.findOneAndUpdate(
    { payoutId: String(payoutId) },
    { $set: { status: "void", voidReason: reason, voidAt: now, voidBy: admin.id, updatedAt: now } },
    { returnDocument: "after" }
  );
  if (updated) {
    await writeAuditLog({
      actor: admin,
      action: "payout.void",
      targetType: "payout",
      targetId: payoutId,
      reason,
    });
  }
  return plain(updated);
}
