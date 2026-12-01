import { getDb } from "@/lib/db";
import { randomBytes } from "crypto";
import { parseSlotIST } from "@/lib/pipelineRules";
import { listPreferredSlots, formatSlotLabel, MAX_PREFERRED_SLOTS } from "@/lib/preferredSlots";
import {
  LEAD_STATUSES,
  SYSTEM_LEAD_STATUSES,
  CUSTOMER_TYPES,
} from "@/lib/leadOptions";

// Lead shape:
// {
//   _id, leadId: "FP-260915-A1B2C3",
//   name, phone (10 digits), email, address, pinCode,
//   goal, notes,
//   packageSlug, packageName, packageType,
//   slots: [{ priority: 1|2|3, date: "2026-09-20", time: "17:00" }],
//   consent, consentAt, source, campaign, medium,
//   paymentStatus: "pending" | "paid"   (old leads have none = visible),
//   amount (paise), currency: "INR",
//   razorpayOrderId, razorpayPaymentId, paidAt,
//   status: "New Request",
//   customerType: "new" | "returning"   (old leads have none = "new"),
//   startMode: "trial" | "direct" | null  (main packages only, see setLeadCustomerType),
//   enrollmentId: string | null          (set once a main-package enrollment exists),
//   assignedTo: userId | null, assignedToName: string | null,
//   nextFollowUpAt: Date | null,
//   isDuplicate, duplicateOfLeadId,
//   notes list: callNotes: [{ text, by, byName, at }],
//   history: [{ status, at, by }],
//   createdAt, updatedAt
// }

let indexesReady = false;

async function ensureIndexes(db) {
  if (indexesReady) return;
  const col = db.collection("leads");
  await col.createIndex({ leadId: 1 }, { unique: true });
  await col.createIndex({ phone: 1 });
  await col.createIndex({ email: 1 });
  await col.createIndex({ status: 1, createdAt: -1 });
  await col.createIndex({ razorpayOrderId: 1 }, { sparse: true });
  indexesReady = true;
}

function generateLeadId() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `FP-${yy}${mm}${dd}-${rand}`;
}

export async function createLead(data) {
  const db = await getDb();
  await ensureIndexes(db);
  const col = db.collection("leads");

  // Same phone or email submitting again: flag it for sales, never block the customer.
  // Unpaid attempts are ignored so they don't make a later paid lead look like a duplicate.
  const earlier = await col.findOne(
    {
      $or: [{ phone: data.phone }, { email: data.email }],
      paymentStatus: { $ne: "pending" },
    },
    { projection: { leadId: 1 }, sort: { createdAt: 1 } }
  );

  const now = new Date();

  for (let attempt = 0; attempt < 3; attempt++) {
    const leadId = generateLeadId();
    try {
      await col.insertOne({
        leadId,
        ...data,
        status: "New Request",
        customerType: "new",
        startMode: null,
        enrollmentId: null,
        assignedTo: null,
        assignedToName: null,
        nextFollowUpAt: null,
        callNotes: [],
        isDuplicate: !!earlier,
        duplicateOfLeadId: earlier ? earlier.leadId : null,
        history: [{ status: "New Request", at: now, by: "system" }],
        createdAt: now,
        updatedAt: now,
      });
      return { leadId, isDuplicate: !!earlier };
    } catch (error) {
      if (error?.code === 11000 && attempt < 2) continue; // leadId clash, retry
      throw error;
    }
  }
}

/* ============================================================
   PAYMENT FUNCTIONS
============================================================ */

export async function attachOrderToLead(leadId, orderId) {
  const db = await getDb();
  await db
    .collection("leads")
    .updateOne(
      { leadId },
      { $set: { razorpayOrderId: orderId, updatedAt: new Date() } }
    );
}

// Atomic + idempotent: returns the lead only on the FIRST confirmation,
// null if it was already paid or the order is unknown.
export async function markLeadPaid({ orderId, paymentId }) {
  const db = await getDb();
  const now = new Date();

  const result = await db.collection("leads").findOneAndUpdate(
    { razorpayOrderId: orderId, paymentStatus: { $ne: "paid" } },
    {
      $set: {
        paymentStatus: "paid",
        razorpayPaymentId: paymentId,
        paidAt: now,
        updatedAt: now,
      },
      $push: {
        callNotes: {
          text: `Online payment received (${paymentId}).`,
          by: "system",
          byName: "System",
          at: now,
        },
      },
    },
    { returnDocument: "after" }
  );
  return plain(result);
}

/* ============================================================
   SALES FUNCTIONS
============================================================ */

// Turns Dates and ObjectIds into plain strings so pages can pass them around
const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

// Hides unpaid (abandoned checkout) leads from sales.
// Old leads have no paymentStatus, so $ne keeps them visible.
const VISIBLE = { paymentStatus: { $ne: "pending" } };

const istToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const endOfTodayIST = () => new Date(`${istToday()}T23:59:59.999+05:30`);

export async function getLeadStats() {
  const db = await getDb();
  const col = db.collection("leads");

  const [
    total,
    newLeads,
    followUpsDue,
    pendingDemos,
    confirmedDemos,
    awaitingFeedback,
    trainerChange,
    refundReview,
  ] =
    await Promise.all([
      col.countDocuments({ ...VISIBLE }),
      col.countDocuments({ ...VISIBLE, status: "New Request" }),
      col.countDocuments({
        ...VISIBLE,
        nextFollowUpAt: { $lte: endOfTodayIST() },
        status: { $ne: "Converted / Closed" },
      }),
      col.countDocuments({
        ...VISIBLE,
        status: { $in: ["Demo Pending", "Pending Payment"] },
      }),
      col.countDocuments({ ...VISIBLE, status: "Demo Confirmed" }),
      col.countDocuments({ ...VISIBLE, status: "Awaiting Feedback" }),
      col.countDocuments({ ...VISIBLE, status: "Trainer Change" }),
      col.countDocuments({ ...VISIBLE, status: "Refund Review" }),
    ]);

  return {
    total,
    newLeads,
    followUpsDue,
    pendingDemos,
    confirmedDemos,
    awaitingFeedback,
    trainerChange,
    refundReview,
  };
}

// status can be a pipeline status, or "due" for follow-ups due today or overdue
export async function listLeads({ status = "", q = "", limit = 100 } = {}) {
  const db = await getDb();
  const filter = { ...VISIBLE };

  if (status === "due") {
    filter.nextFollowUpAt = { $lte: endOfTodayIST() };
    filter.status = { $ne: "Converted / Closed" };
  } else if (LEAD_STATUSES.includes(status)) {
    filter.status = status;
  }

  const term = q.trim().slice(0, 60);
  if (term) {
    const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }, { leadId: rx }];
  }

  const leads = await db
    .collection("leads")
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return plain(leads);
}

export async function getLeadByLeadId(leadId) {
  const db = await getDb();
  return plain(await db.collection("leads").findOne({ leadId }));
}

export async function updateLeadStatus(leadId, status, by) {
  if (!LEAD_STATUSES.includes(status)) throw new Error("Invalid status");

  // Financial / enrollment statuses are set by the enrollment flow only.
  if (SYSTEM_LEAD_STATUSES.includes(status)) {
    throw new Error("Invalid status");
  }

  const db = await getDb();
  const now = new Date();

  const result = await db.collection("leads").findOneAndUpdate(
    { leadId },
    {
      $set: { status, updatedAt: now },
      $push: { history: { status, at: now, by } },
    },
    { returnDocument: "after" }
  );
  return plain(result);
}

// Used by the enrollment flow (not by the status dropdown). Allows every status,
// including the system-only ones, and records which enrollment caused the change.
export async function setLeadStatusSystem(
  leadId,
  status,
  by,
  { action = "", enrollmentId = "", bookingId = "" } = {}
) {
  if (!LEAD_STATUSES.includes(status)) throw new Error("Invalid status");

  const db = await getDb();
  const now = new Date();

  const entry = { status, at: now, by: by || "system" };
  if (action) entry.action = action;
  if (enrollmentId) entry.enrollmentId = enrollmentId;
  if (bookingId) entry.bookingId = bookingId;

  const result = await db.collection("leads").findOneAndUpdate(
    { leadId },
    {
      $set: { status, updatedAt: now },
      $push: { history: entry },
    },
    { returnDocument: "after" }
  );
  return plain(result);
}

// Sales marks the customer as new (trial first) or returning (starts directly).
// Only allowed before the enrollment exists. For demo packages the choice is stored
// but startMode stays null, because only main packages have a trial.
export async function setLeadCustomerType(leadId, customerType, by, byName) {
  if (!CUSTOMER_TYPES.includes(customerType)) {
    throw new Error("Invalid customer type");
  }

  const db = await getDb();
  const lead = await db.collection("leads").findOne({ leadId });

  if (!lead) return null;

  if (lead.enrollmentId) {
    throw new Error("ENROLLMENT_EXISTS");
  }

  const startMode =
    lead.packageType === "main"
      ? customerType === "returning"
        ? "direct"
        : "trial"
      : null;

  const now = new Date();

  const result = await db.collection("leads").findOneAndUpdate(
    // enrollmentId null also matches old leads that have no such field
    { leadId, enrollmentId: null },
    {
      $set: { customerType, startMode, updatedAt: now },
      $push: {
        callNotes: {
          text:
            customerType === "returning"
              ? "Marked as a returning customer (package starts directly)."
              : "Marked as a new customer (trial with trainers first).",
          by,
          byName: byName || "Sales",
          at: now,
        },
      },
    },
    { returnDocument: "after" }
  );

  if (!result) throw new Error("ENROLLMENT_EXISTS");

  return plain(result);
}

// Sales adds a time the customer agreed to on the phone. Only used when none of the
// customer's own preferred times is left (they passed, or were already tried).
export async function addLeadSlot(leadId, { date, time }, by, byName) {
  const at = parseSlotIST(date, time);

  if (!at) throw new Error("INVALID_SLOT");
  if (at.getTime() <= Date.now()) throw new Error("SLOT_IN_PAST");

  const db = await getDb();
  const lead = await db.collection("leads").findOne({ leadId });

  if (!lead) return null;

  const existing = listPreferredSlots(lead.slots);

  if (existing.some((s) => s.date === date && s.time === time)) {
    throw new Error("SLOT_EXISTS");
  }

  if (existing.length >= MAX_PREFERRED_SLOTS) {
    throw new Error("TOO_MANY_SLOTS");
  }

  const now = new Date();
  const priority = Math.max(0, ...existing.map((s) => s.priority)) + 1;

  const result = await db.collection("leads").findOneAndUpdate(
    { leadId },
    {
      $push: {
        slots: { priority, date, time, addedBySales: true, addedBy: byName || by, addedAt: now },
        callNotes: {
          text: `Added a preferred time the customer agreed to: ${formatSlotLabel(date, time)}.`,
          by,
          byName: byName || "Sales",
          at: now,
        },
      },
      $set: { updatedAt: now },
    },
    { returnDocument: "after" }
  );

  return plain(result);
}

export async function linkEnrollmentToLead(leadId, enrollmentId, startMode) {
  const db = await getDb();

  const result = await db.collection("leads").updateOne(
    { leadId },
    { $set: { enrollmentId, startMode, updatedAt: new Date() } }
  );

  return result.matchedCount > 0;
}

export async function addLeadNote(leadId, text, by, byName) {
  const db = await getDb();
  const now = new Date();

  const result = await db.collection("leads").findOneAndUpdate(
    { leadId },
    {
      $set: { updatedAt: now },
      $push: { callNotes: { text, by, byName: byName || "Sales", at: now } },
    },
    { returnDocument: "after" }
  );
  return plain(result);
}

// date: "YYYY-MM-DD" (India time) or null to clear
export async function setFollowUp(leadId, date) {
  const db = await getDb();
  const value = date ? new Date(`${date}T09:00:00+05:30`) : null;

  const result = await db.collection("leads").findOneAndUpdate(
    { leadId },
    { $set: { nextFollowUpAt: value, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  return plain(result);
}

export async function assignLead(leadId, userId, userName) {
  const db = await getDb();

  const result = await db.collection("leads").findOneAndUpdate(
    { leadId },
    {
      $set: {
        assignedTo: userId || null,
        assignedToName: userId ? userName || "Sales" : null,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );
  return plain(result);
}