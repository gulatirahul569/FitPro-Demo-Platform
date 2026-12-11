import { getDb } from "@/lib/db";
import { randomBytes } from "crypto";
import { getPackageBySlug } from "@/lib/models/package";
import {
  notifyRefundReview,
  notifyRefundProcessed,
  notifyPackageActivated,
} from "@/lib/notifications";
import {
  linkEnrollmentToLead,
  setLeadStatusSystem,
  getLeadByLeadId,
} from "@/lib/models/lead";
import { FEATURES } from "@/lib/features";
import { checkOnboardingGate } from "@/lib/customerMatching";
import { linkEnrollmentToCustomer } from "@/lib/models/customer";
import {
  DEFAULT_MAX_TRAINER_ATTEMPTS,
  ENROLLMENT_STATUSES,
  START_MODES,
  RuleError,
  buildEnrollment,
  parseSessionCount,
  applyStartAttempt,
  applyAttemptOutcome,
  applyAttemptEnded,
  applySessionUsed,
  applyRefundReview,
  applySetTrainer,
  applyRefundStart,
  applyRefundResult,
  applyReopenTrial,
} from "@/lib/enrollmentRules";

// Enrollment = one purchase of a MAIN package by one customer.
//
//   {
//     _id, enrollmentId: "EN-260915-A1B2C3", leadId,
//     packageSlug, packageName, customerName/Phone/Email,
//     amount (paise), currency,
//     sessionsTotal, sessionsUsed,
//     startMode: "trial" | "direct", maxAttempts,
//     status: "Trial" | "Active" | "Refund Review" | "Refunded" | "Completed" | "Cancelled",
//     trainerId, trainerName,              // the approved trainer (set when Active)
//     attempts: [{ number, trainerId, trainerName, bookingId,
//                  status, reason, scheduledAt, decidedAt, decidedBy }],
//     refund: null | { status, reason, requestedAt, requestedBy, ... },
//     activatedAt, completedAt, history: [...],
//     version, createdAt, updatedAt
//   }
//
// All state changes go through the pure rules in lib/enrollmentRules.js and are saved
// with a version check, so two people acting at once cannot overwrite each other.
// Money is never stored here: payment lives on the lead.

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("enrollments");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ enrollmentId: 1 }, { unique: true });
      await col.createIndex({ leadId: 1 }, { unique: true }); // one enrollment per lead
      await col.createIndex({ status: 1, createdAt: -1 });
      await col.createIndex({ trainerId: 1, status: 1 });
    } catch (error) {
      console.error("Enrollment index creation failed:", error);
    }
  }

  return col;
}

function generateEnrollmentId() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `EN-${yy}${mm}${dd}-${rand}`;
}

/* ------------------------------- reads ------------------------------- */

export async function getEnrollmentById(enrollmentId) {
  const col = await getCol();
  return plain(await col.findOne({ enrollmentId }));
}

export async function getEnrollmentsByUserId(userId, email = "") {
  const db = await getDb();
  const uid = String(userId || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();

  const orClauses = [];
  if (uid) {
    const linkedCustomer = await db.collection("customers").findOne(
      { userId: uid },
      { projection: { enrollmentIds: 1 } }
    );
    const enrollmentIds = Array.isArray(linkedCustomer?.enrollmentIds)
      ? linkedCustomer.enrollmentIds.filter(Boolean)
      : [];
    if (enrollmentIds.length > 0) {
      orClauses.push({ enrollmentId: { $in: enrollmentIds } });
    }
  }
  if (cleanEmail) {
    orClauses.push({ customerEmail: cleanEmail });
  }

  if (orClauses.length === 0) return [];

  const col = db.collection("enrollments");
  return plain(
    await col
      .find(orClauses.length === 1 ? orClauses[0] : { $or: orClauses })
      .sort({ createdAt: -1 })
      .toArray()
  );
}

export async function getEnrollmentByLeadId(leadId) {
  const col = await getCol();
  return plain(await col.findOne({ leadId }));
}

export async function listEnrollments({ status = "", limit = 100 } = {}) {
  const col = await getCol();
  const filter = ENROLLMENT_STATUSES.includes(status) ? { status } : {};

  return plain(await col.find(filter).sort({ createdAt: -1 }).limit(limit).toArray());
}

// Enrollments a trainer is responsible for (approved trainer, or an open trial attempt).
export async function listEnrollmentsByTrainer(trainerId, statuses = ["Active", "Trial"]) {
  const col = await getCol();

  const docs = await col
    .find({
      status: { $in: statuses },
      $or: [{ trainerId }, { "attempts.trainerId": trainerId }],
    })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();

  return plain(docs);
}

export async function getEnrollmentStats() {
  const col = await getCol();

  const counts = await Promise.all(
    ENROLLMENT_STATUSES.map((status) => col.countDocuments({ status }))
  );

  const stats = { total: counts.reduce((a, b) => a + b, 0) };
  ENROLLMENT_STATUSES.forEach((status, i) => {
    stats[status] = counts[i];
  });

  return stats;
}

/* ------------------------------- create ------------------------------- */

// Safe to call more than once for the same lead: returns the existing enrollment.
// `lead` is a plain lead object (see getLeadByLeadId).
//
// startMode "trial"  : new customer, trainer attempts first
// startMode "direct" : returning customer, package is Active straight away
//                      (optionally with `trainer: { trainerId, trainerName }`)
export async function createEnrollmentForLead(
  lead,
  { startMode, trainer = null, by = "system", byName = "Sales", enforceOnboarding = FEATURES.customerOnboarding } = {}
) {
  if (!lead || lead.packageType !== "main") {
    throw new RuleError(
      "NOT_MAIN_PACKAGE",
      "Only main-package leads can have a package enrollment."
    );
  }

  if (lead.paymentStatus === "pending") {
    throw new RuleError("LEAD_NOT_PAID", "This lead has not completed payment.");
  }

  const col = await getCol();

  const existing = await col.findOne({ leadId: lead.leadId });
  if (existing) return { enrollment: plain(existing), created: false, warning: "" };

  const gate = checkOnboardingGate(lead, { customerOnboardingEnabled: enforceOnboarding });
  if (!gate.ok) {
    throw new RuleError(gate.code, gate.message);
  }

  const mode =
    startMode || (lead.startMode ? lead.startMode : lead.customerType === "returning" ? "direct" : "trial");

  if (!START_MODES.includes(mode)) {
    throw new RuleError("INVALID_START_MODE", "Start mode must be trial or direct.");
  }

  const pkg = await getPackageBySlug(lead.packageSlug);
  const sessionsTotal = parseSessionCount(pkg?.sessions);

  for (let attempt = 0; attempt < 3; attempt++) {
    const doc = buildEnrollment({
      enrollmentId: generateEnrollmentId(),
      lead,
      startMode: mode,
      sessionsTotal,
      maxAttempts: DEFAULT_MAX_TRAINER_ATTEMPTS,
      trainer,
      by: byName || by,
    });

    try {
      await col.insertOne(doc);

      let warning = "";

      // Best-effort link back to the lead and customer (separate write, not a transaction).
      try {
        await linkEnrollmentToLead(lead.leadId, doc.enrollmentId, mode);
        if (lead.customerId) {
          await linkEnrollmentToCustomer(lead.customerId, doc.enrollmentId);
        }
      } catch (error) {
        console.error("Link enrollment to lead failed:", error);
        warning = "Enrollment created, but it could not be linked to the lead.";
      }

      if (mode === "direct") {
        const syncWarning = await syncLead(doc, "Package Active", {
          by: byName || by,
          action: "enrollment-direct-start",
        });
        warning = warning || syncWarning;

        await notifyPackageActivated(doc);
      }

      return { enrollment: plain(doc), created: true, warning };
    } catch (error) {
      if (error?.code === 11000) {
        // Another request created it first, or the id clashed.
        const raced = await col.findOne({ leadId: lead.leadId });
        if (raced) return { enrollment: plain(raced), created: false, warning: "" };
        if (attempt < 2) continue;
      }
      throw error;
    }
  }
}

/* ------------------------- state changes (rules) ------------------------- */

async function syncLead(enrollment, leadStatus, { by, action, bookingId }) {
  if (!leadStatus) return "";

  try {
    const lead = await setLeadStatusSystem(enrollment.leadId, leadStatus, by, {
      action,
      enrollmentId: enrollment.enrollmentId,
      bookingId,
    });

    return lead ? "" : "Enrollment updated, but the related lead was not found.";
  } catch (error) {
    console.error("Enrollment lead sync failed:", {
      enrollmentId: enrollment.enrollmentId,
      error,
    });

    return "Enrollment updated, but the lead status could not be synced. Please review the lead.";
  }
}

// Read -> apply pure rule -> save only if nobody changed it in between.
async function mutate(enrollmentId, apply) {
  const col = await getCol();

  const current = await col.findOne({ enrollmentId });
  if (!current) throw new RuleError("ENROLLMENT_NOT_FOUND", "Enrollment not found.");

  const { enrollment: next, leadStatus } = apply(current);

  const saved = await col.replaceOne(
    { _id: current._id, version: current.version },
    { ...next, _id: current._id, version: (current.version || 0) + 1 }
  );

  if (saved.matchedCount === 0) {
    throw new RuleError(
      "ENROLLMENT_CONFLICT",
      "This package was just updated by someone else. Refresh and try again."
    );
  }

  return { enrollment: { ...next, version: (current.version || 0) + 1 }, leadStatus };
}

async function run(enrollmentId, apply, { by, action, bookingId }) {
  const { enrollment, leadStatus } = await mutate(enrollmentId, apply);
  const warning = await syncLead(enrollment, leadStatus, { by, action, bookingId });

  // Refund events are important enough to tell someone (email, never blocks).
  const last = enrollment.history?.[enrollment.history.length - 1]?.action;

  if (last === "refund-processed") {
    await notifyRefundProcessed(enrollment);
  } else if (last === "attempt-approved") {
    await notifyPackageActivated(enrollment);
  } else if (
    enrollment.status === "Refund Review" &&
    (last === "refund-review-requested" || last === "attempt-rejected")
  ) {
    await notifyRefundReview(enrollment);
  }

  return { enrollment: plain(enrollment), warning };
}

// Call AFTER the intro booking exists (you need its bookingId). Use
// checkCanStartAttempt() from lib/enrollmentRules first, so the booking is not created
// for a trainer who is not allowed. If this throws, cancel the booking you created.
export async function startTrialAttempt(
  enrollmentId,
  { trainerId, trainerName, bookingId, by, byName }
) {
  return run(
    enrollmentId,
    (e) =>
      applyStartAttempt(e, {
        trainerId,
        trainerName,
        bookingId,
        by: byName || by,
      }),
    { by: byName || by, action: "attempt-scheduled", bookingId }
  );
}

// The customer's verdict: outcome is "approved" or "rejected".
export async function recordAttemptOutcome(
  enrollmentId,
  { bookingId, outcome, reason, by, byName }
) {
  return run(
    enrollmentId,
    (e) =>
      applyAttemptOutcome(e, {
        bookingId,
        outcome,
        reason,
        by: byName || by,
      }),
    { by: byName || by, action: `attempt-${outcome}`, bookingId }
  );
}

// Attempt ended with no verdict: status is "Trainer Declined", "No Show" or "Cancelled".
export async function endTrialAttempt(
  enrollmentId,
  { bookingId, status, reason, by, byName }
) {
  return run(
    enrollmentId,
    (e) =>
      applyAttemptEnded(e, {
        bookingId,
        status,
        reason,
        by: byName || by,
      }),
    { by: byName || by, action: "attempt-ended", bookingId }
  );
}

export async function recordSessionUsed(enrollmentId, { by, byName } = {}) {
  return run(enrollmentId, (e) => applySessionUsed(e, { by: byName || by }), {
    by: byName || by,
    action: "session-used",
  });
}

export async function requestRefundReview(enrollmentId, { reason, by, byName }) {
  return run(
    enrollmentId,
    (e) => applyRefundReview(e, { reason, by: byName || by }),
    { by: byName || by, action: "refund-review-requested" }
  );
}

export async function setEnrollmentTrainer(enrollmentId, { trainerId, trainerName, by, byName }) {
  return run(
    enrollmentId,
    (e) => applySetTrainer(e, { trainerId, trainerName, by: byName || by }),
    { by: byName || by, action: "trainer-set" }
  );
}

// Admin gives the customer more trainer attempts instead of refunding.
export async function reopenTrial(enrollmentId, { extraAttempts = 1, reason, by, byName }) {
  return run(
    enrollmentId,
    (e) => applyReopenTrial(e, { extraAttempts, reason, by: byName || by }),
    { by: byName || by, action: "trial-reopened" }
  );
}

// Default gateway call. Loaded lazily so importing this file never needs the
// Razorpay keys (and tests can pass their own function).
async function refundWithRazorpay(paymentId, amountPaise, { enrollmentId, leadId }) {
  const { razorpay } = await import("@/lib/razorpay");

  return razorpay.payments.refund(paymentId, {
    amount: amountPaise,
    speed: "normal",
    // Same receipt on a retry means Razorpay rejects a duplicate instead of paying twice.
    receipt: enrollmentId,
    notes: { enrollmentId, leadId },
  });
}

// Admin refund for a package in Refund Review. amountPaise is decided by admin
// (company policy is applied by a person for now).
//
// Order matters, so money is never sent twice:
//   1. mark the refund "Processing" (version-checked: a double click fails here)
//   2. call the payment gateway
//   3. record the result (Refunded, or Failed so admin can retry)
export async function processRefund(
  enrollmentId,
  { amountPaise, note, by, byName },
  { refund = refundWithRazorpay } = {}
) {
  const enrollment = await getEnrollmentById(enrollmentId);

  if (!enrollment) throw new RuleError("ENROLLMENT_NOT_FOUND", "Enrollment not found.");

  const lead = await getLeadByLeadId(enrollment.leadId);

  if (!lead?.razorpayPaymentId || lead.paymentStatus !== "paid") {
    throw new RuleError(
      "NO_PAYMENT_TO_REFUND",
      "There is no confirmed online payment to refund for this package."
    );
  }

  const actor = byName || by;

  await mutate(enrollmentId, (e) =>
    applyRefundStart(e, {
      amountPaise,
      paidAmountPaise: Number(lead.amount || 0),
      note,
      by: actor,
    })
  );

  let outcome;

  try {
    const result = await refund(lead.razorpayPaymentId, amountPaise, {
      enrollmentId,
      leadId: lead.leadId,
    });

    outcome = { ok: true, razorpayRefundId: result?.id || "" };
  } catch (error) {
    console.error("Razorpay refund failed:", { enrollmentId, error });

    outcome = {
      ok: false,
      error: error?.error?.description || error?.message || "Refund failed.",
    };
  }

  const saved = await run(
    enrollmentId,
    (e) => applyRefundResult(e, { ...outcome, by: actor }),
    { by: actor, action: outcome.ok ? "refund-processed" : "refund-failed" }
  );

  return { ...saved, ok: outcome.ok, error: outcome.ok ? "" : outcome.error };
}
