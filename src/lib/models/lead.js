import { getDb } from "@/lib/db";
import { randomBytes, createHash } from "crypto";
import { parseSlotIST } from "@/lib/pipelineRules";
import { listPreferredSlots, formatSlotLabel, MAX_PREFERRED_SLOTS } from "@/lib/preferredSlots";
import { FEATURES } from "@/lib/features";
import { phonesMatch } from "@/lib/customerMatching";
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
  await col.createIndex({ onboardingTokenHash: 1 }, { sparse: true });
  await col.createIndex({ customerId: 1 }, { sparse: true });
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
export async function setLeadCustomerType(
  leadId,
  customerType,
  by,
  byName,
  { adminOverride = false, reason = "" } = {}
) {
  if (!CUSTOMER_TYPES.includes(customerType)) {
    throw new Error("Invalid customer type");
  }

  if (FEATURES.customerOnboarding && !adminOverride) {
    throw new Error("ONBOARDING_CONTROLS_CUSTOMER_TYPE");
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
  const noteSuffix = reason ? ` Reason: ${String(reason).trim().slice(0, 300)}` : "";

  const result = await db.collection("leads").findOneAndUpdate(
    // enrollmentId null also matches old leads that have no such field
    { leadId, enrollmentId: null },
    {
      $set: { customerType, startMode, updatedAt: now },
      $push: {
        callNotes: {
          text:
            (customerType === "returning"
              ? "Marked as a returning customer (package starts directly)."
              : "Marked as a new customer (trial with trainers first).") + noteSuffix,
          by,
          byName: byName || (adminOverride ? "Admin" : "Sales"),
          at: now,
        },
      },
    },
    { returnDocument: "after" }
  );

  if (!result) throw new Error("ENROLLMENT_EXISTS");

  return plain(result);
}

export async function overrideLeadCustomerType(leadId, { customerType, reason, actor }) {
  const cleanReason = String(reason || "").trim().slice(0, 500);
  if (!cleanReason) throw new Error("REASON_REQUIRED");
  const updated = await setLeadCustomerType(
    leadId,
    customerType,
    actor?.id || "admin",
    actor?.name || "Admin",
    { adminOverride: true, reason: cleanReason }
  );
  if (!updated) return null;

  const { writeAuditLog } = await import("@/lib/models/auditLog");
  await writeAuditLog({
    actor,
    action: "lead.customer_type_overridden",
    targetType: "lead",
    targetId: leadId,
    reason: cleanReason,
    meta: { customerType },
  });
  return updated;
}

const ONBOARDING_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ONBOARDING_PHONE_ATTEMPTS = 5;

export function hashOnboardingToken(rawToken) {
  return createHash("sha256").update(String(rawToken || "")).digest("hex");
}

export async function createLeadOnboardingLink(leadId, { by = "system", byName = "Sales" } = {}) {
  const db = await getDb();
  await ensureIndexes(db);
  const col = db.collection("leads");

  const lead = await col.findOne({ leadId });
  if (!lead) return null;

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashOnboardingToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ONBOARDING_TOKEN_TTL_MS);

  const nextStatus = lead.onboardingStatus === "complete" ? "complete" : "pending";

  const updated = await col.findOneAndUpdate(
    { leadId },
    {
      $set: {
        onboardingStatus: nextStatus,
        onboardingTokenHash: tokenHash,
        onboardingTokenExpiresAt: expiresAt,
        onboardingPhoneAttempts: 0,
        onboardingLockedAt: null,
        updatedAt: now,
      },
      $push: {
        callNotes: {
          text: "Onboarding link generated for customer.",
          by,
          byName,
          at: now,
        },
      },
    },
    { returnDocument: "after" }
  );

  return {
    rawToken,
    expiresAt,
    lead: plain(updated),
  };
}

export async function getLeadByOnboardingToken(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return null;
  const db = await getDb();
  await ensureIndexes(db);
  const tokenHash = hashOnboardingToken(rawToken);
  return plain(await db.collection("leads").findOne({ onboardingTokenHash: tokenHash }));
}

export async function verifyOnboardingLinkPhone(rawToken, phoneInput, now = new Date()) {
  const db = await getDb();
  const col = db.collection("leads");
  const tokenHash = hashOnboardingToken(rawToken);
  const lead = await col.findOne({ onboardingTokenHash: tokenHash });

  if (!lead) {
    return { ok: false, status: 404, error: "This onboarding link is invalid or has already been used." };
  }

  if (lead.onboardingStatus === "complete") {
    return { ok: false, status: 409, error: "Onboarding for this request is already complete." };
  }

  if (lead.onboardingTokenExpiresAt && new Date(lead.onboardingTokenExpiresAt).getTime() <= now.getTime()) {
    return { ok: false, status: 410, error: "This onboarding link has expired. Please ask KP WELLORA for a new link." };
  }

  if (lead.onboardingLockedAt || (lead.onboardingPhoneAttempts || 0) >= MAX_ONBOARDING_PHONE_ATTEMPTS) {
    return {
      ok: false,
      status: 423,
      locked: true,
      error: "This onboarding link is locked after too many incorrect phone attempts. Please ask KP WELLORA for a new link.",
    };
  }

  const matched = phonesMatch(lead.phoneE164 || lead.phone, phoneInput);
  if (matched) {
    return { ok: true, lead: plain(lead) };
  }

  const nextAttempts = (lead.onboardingPhoneAttempts || 0) + 1;
  const lockedNow = nextAttempts >= MAX_ONBOARDING_PHONE_ATTEMPTS;

  await col.updateOne(
    { leadId: lead.leadId },
    {
      $set: {
        onboardingPhoneAttempts: nextAttempts,
        ...(lockedNow ? { onboardingLockedAt: now } : {}),
        updatedAt: now,
      },
    }
  );

  if (lockedNow) {
    return {
      ok: false,
      status: 423,
      locked: true,
      attemptsLeft: 0,
      error: "Too many incorrect phone attempts. This link is now locked.",
    };
  }

  return {
    ok: false,
    status: 403,
    locked: false,
    attemptsLeft: MAX_ONBOARDING_PHONE_ATTEMPTS - nextAttempts,
    error: `Phone number does not match our record (${MAX_ONBOARDING_PHONE_ATTEMPTS - nextAttempts} tries remaining).`,
  };
}

export async function markLeadOnboardingComplete(
  leadId,
  {
    customerId = null,
    matchStatus = "new",
    customerType = "new",
    startMode = null,
    filledBy = "customer",
    by = "system",
    byName = "System",
    onboardingDraft = null,
    possibleMatchCustomerIds = [],
  }
) {
  const db = await getDb();
  const now = new Date();

  const setFields = {
    onboardingStatus: "complete",
    onboardingCompletedAt: now,
    onboardingFilledBy: filledBy,
    matchStatus,
    customerType,
    startMode,
    updatedAt: now,
  };

  if (customerId) setFields.customerId = customerId;
  if (onboardingDraft !== undefined) setFields.onboardingDraft = onboardingDraft;
  if (possibleMatchCustomerIds) setFields.possibleMatchCustomerIds = possibleMatchCustomerIds;

  const noteText =
    matchStatus === "possible"
      ? `Customer onboarding submitted (${filledBy}). Possible match flagged for admin review.`
      : `Customer onboarding completed (${filledBy}). Match: ${matchStatus}.`;

  const result = await db.collection("leads").findOneAndUpdate(
    { leadId },
    {
      $set: setFields,
      $unset: {
        onboardingTokenHash: "",
        onboardingTokenExpiresAt: "",
      },
      $push: {
        callNotes: {
          text: noteText,
          by: by || "system",
          byName: byName || "System",
          at: now,
        },
        history: {
          status: "Onboarding Completed",
          action: "onboarding-complete",
          matchStatus,
          at: now,
          by: byName || "System",
        },
      },
    },
    { returnDocument: "after" }
  );

  return plain(result);
}

export async function findPendingOnboardingLeadsForUser(email) {
  if (!email) return [];
  const db = await getDb();
  const cleanEmail = String(email).trim().toLowerCase();
  const leads = await db
    .collection("leads")
    .find({
      email: cleanEmail,
      paymentStatus: { $ne: "pending" },
      packageType: "main",
      onboardingStatus: { $ne: "complete" },
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();
  return plain(leads);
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
// A customer may hold several bookings, but their sessions must be 2 hours apart.
// Returns the existing session that is too close to one of the new slots, or null.
const GAP_MS = 2 * 60 * 60 * 1000;
const startsAt = (slot) => new Date(`${slot.date}T${slot.time}:00+05:30`).getTime();

export async function findTimeClash({ email, phoneE164, slots }) {
  const or = [];
  if (email) or.push({ email: String(email).trim().toLowerCase() });
  if (phoneE164) or.push({ phoneE164 });
  if (!or.length || !slots?.length) return null;

  const db = await getDb();
  const leads = await db
    .collection("leads")
    .find({
      $or: or,
      paymentStatus: "paid",
      status: { $nin: ["Demo Completed", "Converted / Closed", "Refunded"] },
    })
    .toArray();

  for (const lead of leads) {
    const sessions = await db.collection("demoBookings").find({ leadId: lead.leadId }).toArray();
    const active = sessions.filter((b) =>
      ["Confirmed", "Waiting for Trainer", "Waiting for Customer", "Rescheduled", "Pending Payment"].includes(b.status)
    );
    // Before a session is scheduled, any of the customer's preferred times may be chosen
    const taken = sessions.length
      ? active.flatMap((b) => [b, { date: b.proposedDate, time: b.proposedTime }])
      : lead.slots || [];

    const clash = taken.find((old) => slots.some((slot) => Math.abs(startsAt(slot) - startsAt(old)) < GAP_MS));
    if (clash) return { date: clash.date, time: clash.time };
  }
  return null;
}
