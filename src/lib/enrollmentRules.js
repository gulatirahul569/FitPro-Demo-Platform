// Pure rules for main-package enrollments and the "trial first" trainer rotation.
//
// No database, no imports: every function takes an enrollment object and returns a
// NEW one (or throws a RuleError). The database layer (models/enrollment.js) reads,
// calls these, and saves with a version check. Keeping the rules pure makes them
// easy to test and impossible to bypass by forgetting a check in one route.
//
// Enrollment lifecycle:
//   Trial  --customer approves trainer-->  Active  --all sessions used-->  Completed
//   Trial  --3 customer rejections----->  Refund Review  -->  Refunded
//   Active/Trial --refund requested---->  Refund Review
//
// Attempt lifecycle (one attempt = one intro session with one trainer):
//   Scheduled -> Approved | Rejected          (customer's verdict, rejections are counted)
//   Scheduled -> Trainer Declined | No Show | Cancelled   (NOT counted against the customer)

export const DEFAULT_MAX_TRAINER_ATTEMPTS = 3;

export const START_MODES = ["trial", "direct"];

export const ENROLLMENT_STATUSES = [
  "Trial",
  "Active",
  "Refund Review",
  "Refunded",
  "Completed",
  "Cancelled",
];

export const ATTEMPT_STATUSES = [
  "Scheduled",
  "Approved",
  "Rejected",
  "Trainer Declined",
  "No Show",
  "Cancelled",
];

// Ways an attempt can end WITHOUT a customer verdict.
export const ATTEMPT_END_STATUSES = ["Trainer Declined", "No Show", "Cancelled"];

// A trainer in one of these states is never offered to the same customer again.
// (Declined / No Show / Cancelled trainers can be tried again, e.g. on another day.)
const BLOCKING_ATTEMPT_STATUSES = ["Scheduled", "Approved", "Rejected"];

// Lead pipeline status that matches each enrollment event.
export const LEAD_STATUS_FOR = {
  attemptScheduled: "Intro Scheduled",
  approved: "Package Active",
  rejectedNextTrainer: "Trainer Change",
  refundReview: "Refund Review",
  refunded: "Refunded",
  trialReopened: "Trainer Change",
  packageCompleted: "Converted / Closed",
};

export class RuleError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "RuleError";
    this.code = code;
  }
}

export const isRuleError = (error) => error instanceof RuleError;

/* ------------------------------ helpers ------------------------------ */

const clone = (e) => ({
  ...e,
  attempts: (e.attempts || []).map((a) => ({ ...a })),
  history: [...(e.history || [])],
  refund: e.refund ? { ...e.refund } : null,
});

const cleanText = (value, max = 500) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function log(e, entry) {
  e.history.push(entry);
}

// "8 Sessions" -> 8. Returns 0 when the text has no usable number.
export function parseSessionCount(value) {
  const match = String(value ?? "").match(/\d+/);
  const n = match ? parseInt(match[0], 10) : 0;
  return Number.isFinite(n) && n > 0 && n <= 1000 ? n : 0;
}

export function countRejections(enrollment) {
  return (enrollment?.attempts || []).filter((a) => a.status === "Rejected").length;
}

export function getOpenAttempt(enrollment) {
  return (enrollment?.attempts || []).find((a) => a.status === "Scheduled") || null;
}

// Trainers (userIds) that must be hidden from the assign list for this customer.
export function getBlockedTrainerIds(enrollment) {
  return [
    ...new Set(
      (enrollment?.attempts || [])
        .filter((a) => BLOCKING_ATTEMPT_STATUSES.includes(a.status))
        .map((a) => a.trainerId)
    ),
  ];
}

export function attemptsRemaining(enrollment) {
  const max = enrollment?.maxAttempts || DEFAULT_MAX_TRAINER_ATTEMPTS;
  return Math.max(0, max - countRejections(enrollment));
}

/* --------------------------- build a new one --------------------------- */

// startMode "trial"  -> status Trial  (new customer, trainer attempts first)
// startMode "direct" -> status Active (returning customer, package starts now)
export function buildEnrollment({
  enrollmentId,
  lead,
  startMode,
  sessionsTotal = 0,
  maxAttempts = DEFAULT_MAX_TRAINER_ATTEMPTS,
  trainer = null,
  by = "system",
  now = new Date(),
}) {
  if (!START_MODES.includes(startMode)) {
    throw new RuleError("INVALID_START_MODE", "Start mode must be trial or direct.");
  }

  const direct = startMode === "direct";

  const doc = {
    enrollmentId,
    leadId: lead.leadId,

    // Snapshot of who bought what, so the record still reads fine if the
    // package or lead is edited later. Revenue is always read from the lead.
    packageSlug: lead.packageSlug || "",
    packageName: lead.packageName || "",
    customerName: lead.name || "",
    customerPhone: lead.phone || "",
    customerEmail: lead.email || "",
    amount: Number(lead.amount || 0), // paise, same unit as the lead
    currency: lead.currency || "INR",

    sessionsTotal: Number(sessionsTotal) || 0,
    sessionsUsed: 0,

    startMode,
    maxAttempts: Number(maxAttempts) || DEFAULT_MAX_TRAINER_ATTEMPTS,
    status: direct ? "Active" : "Trial",

    // Set when the customer approves a trainer (or for direct start, if known).
    trainerId: direct && trainer?.trainerId ? trainer.trainerId : null,
    trainerName: direct && trainer?.trainerName ? trainer.trainerName : null,

    attempts: [],
    refund: null,

    activatedAt: direct ? now : null,
    completedAt: null,

    history: [
      {
        action: "created",
        status: direct ? "Active" : "Trial",
        startMode,
        at: now,
        by,
      },
    ],

    version: 0,
    createdAt: now,
    updatedAt: now,
  };

  return doc;
}

/* ------------------------------ attempts ------------------------------ */

export function checkCanStartAttempt(enrollment, trainerId) {
  if (!enrollment || enrollment.status !== "Trial") {
    return {
      ok: false,
      code: "NOT_IN_TRIAL",
      message:
        "Trainer attempts can only be scheduled while the package is in the trial stage.",
    };
  }

  if (!trainerId || typeof trainerId !== "string") {
    return { ok: false, code: "TRAINER_REQUIRED", message: "Please choose a trainer." };
  }

  if (getOpenAttempt(enrollment)) {
    return {
      ok: false,
      code: "ATTEMPT_OPEN",
      message:
        "An intro session is already scheduled. Record the customer's feedback or cancel it first.",
    };
  }

  const max = enrollment.maxAttempts || DEFAULT_MAX_TRAINER_ATTEMPTS;

  if (countRejections(enrollment) >= max) {
    return {
      ok: false,
      code: "LIMIT_REACHED",
      message: "The customer has already tried the maximum number of trainers.",
    };
  }

  if (getBlockedTrainerIds(enrollment).includes(trainerId)) {
    return {
      ok: false,
      code: "TRAINER_ALREADY_TRIED",
      message: "This customer has already tried this trainer. Please choose another.",
    };
  }

  return { ok: true, attemptNumber: countRejections(enrollment) + 1 };
}

export function applyStartAttempt(
  enrollment,
  { trainerId, trainerName, bookingId, by = "Sales", now = new Date() }
) {
  const check = checkCanStartAttempt(enrollment, trainerId);

  if (!check.ok) throw new RuleError(check.code, check.message);

  if (!bookingId) {
    throw new RuleError("BOOKING_REQUIRED", "An intro booking is required for an attempt.");
  }

  const next = clone(enrollment);

  next.attempts.push({
    number: check.attemptNumber,
    trainerId,
    trainerName: trainerName || "",
    bookingId,
    status: "Scheduled",
    reason: "",
    scheduledAt: now,
    decidedAt: null,
    decidedBy: null,
  });

  next.updatedAt = now;

  log(next, {
    action: "attempt-scheduled",
    status: next.status,
    attempt: check.attemptNumber,
    trainerId,
    bookingId,
    at: now,
    by,
  });

  return { enrollment: next, leadStatus: LEAD_STATUS_FOR.attemptScheduled };
}

function findOpenAttemptByBooking(enrollment, bookingId) {
  if (enrollment.status !== "Trial") {
    throw new RuleError(
      "NOT_IN_TRIAL",
      "This package is no longer in the trial stage."
    );
  }

  const attempt = (enrollment.attempts || []).find((a) => a.bookingId === bookingId);

  if (!attempt) {
    throw new RuleError("ATTEMPT_NOT_FOUND", "That intro session is not part of this package.");
  }

  if (attempt.status !== "Scheduled") {
    throw new RuleError(
      "ATTEMPT_NOT_OPEN",
      "Feedback has already been recorded for this intro session."
    );
  }

  return attempt;
}

// The customer's verdict on a trainer: "approved" or "rejected".
export function applyAttemptOutcome(
  enrollment,
  { bookingId, outcome, reason = "", by = "Sales", now = new Date() }
) {
  if (outcome !== "approved" && outcome !== "rejected") {
    throw new RuleError("INVALID_OUTCOME", "Outcome must be approved or rejected.");
  }

  const next = clone(enrollment);
  const attempt = findOpenAttemptByBooking(next, bookingId);
  const cleanReason = cleanText(reason);

  attempt.reason = cleanReason;
  attempt.decidedAt = now;
  attempt.decidedBy = by;
  next.updatedAt = now;

  if (outcome === "approved") {
    attempt.status = "Approved";
    next.status = "Active";
    next.trainerId = attempt.trainerId;
    next.trainerName = attempt.trainerName || null;
    next.activatedAt = now;

    log(next, {
      action: "attempt-approved",
      status: "Active",
      attempt: attempt.number,
      trainerId: attempt.trainerId,
      bookingId,
      at: now,
      by,
    });

    return { enrollment: next, leadStatus: LEAD_STATUS_FOR.approved };
  }

  attempt.status = "Rejected";

  const max = next.maxAttempts || DEFAULT_MAX_TRAINER_ATTEMPTS;
  const exhausted = countRejections(next) >= max;

  if (exhausted) {
    next.status = "Refund Review";
    next.refund = {
      status: "Review",
      reason: `Customer rejected ${max} trainers.`,
      requestedAt: now,
      requestedBy: by,
    };
  }

  log(next, {
    action: "attempt-rejected",
    status: next.status,
    attempt: attempt.number,
    trainerId: attempt.trainerId,
    bookingId,
    reason: cleanReason,
    at: now,
    by,
  });

  return {
    enrollment: next,
    leadStatus: exhausted
      ? LEAD_STATUS_FOR.refundReview
      : LEAD_STATUS_FOR.rejectedNextTrainer,
  };
}

// An attempt that ends without a customer verdict (trainer declined, customer did not
// turn up, session cancelled). It does NOT use up one of the customer's attempts.
export function applyAttemptEnded(
  enrollment,
  { bookingId, status, reason = "", by = "Sales", now = new Date() }
) {
  if (!ATTEMPT_END_STATUSES.includes(status)) {
    throw new RuleError("INVALID_ATTEMPT_STATUS", "Invalid attempt status.");
  }

  const next = clone(enrollment);
  const attempt = findOpenAttemptByBooking(next, bookingId);
  const cleanReason = cleanText(reason);

  attempt.status = status;
  attempt.reason = cleanReason;
  attempt.decidedAt = now;
  attempt.decidedBy = by;
  next.updatedAt = now;

  log(next, {
    action: "attempt-ended",
    status: next.status,
    attempt: attempt.number,
    attemptStatus: status,
    bookingId,
    reason: cleanReason,
    at: now,
    by,
  });

  // The lead status is handled by whoever ended the attempt (e.g. the trainer
  // decline route already moves the lead back to "Availability Check").
  return { enrollment: next, leadStatus: null };
}

/* ------------------------- sessions and refunds ------------------------- */

export function applySessionUsed(enrollment, { by = "Sales", now = new Date() } = {}) {
  if (enrollment.status !== "Active") {
    throw new RuleError("NOT_ACTIVE", "Sessions can only be used on an active package.");
  }

  const total = Number(enrollment.sessionsTotal) || 0;
  const used = Number(enrollment.sessionsUsed) || 0;

  if (total > 0 && used >= total) {
    throw new RuleError("ALL_SESSIONS_USED", "All sessions of this package are already used.");
  }

  const next = clone(enrollment);
  next.sessionsUsed = used + 1;
  next.updatedAt = now;

  const finished = total > 0 && next.sessionsUsed >= total;

  if (finished) {
    next.status = "Completed";
    next.completedAt = now;
  }

  log(next, {
    action: finished ? "package-completed" : "session-used",
    status: next.status,
    sessionsUsed: next.sessionsUsed,
    at: now,
    by,
  });

  return {
    enrollment: next,
    leadStatus: finished ? LEAD_STATUS_FOR.packageCompleted : null,
  };
}

// A returning customer starts directly, so no trainer was approved yet. The first
// session sets the trainer once; changing a trainer mid-package is a later policy.
export function applySetTrainer(
  enrollment,
  { trainerId, trainerName, by = "Sales", now = new Date() }
) {
  if (enrollment.status !== "Active") {
    throw new RuleError("NOT_ACTIVE", "A trainer can only be set on an active package.");
  }

  if (enrollment.trainerId) {
    throw new RuleError(
      "TRAINER_ALREADY_SET",
      "This package already has a trainer."
    );
  }

  if (!trainerId || typeof trainerId !== "string") {
    throw new RuleError("TRAINER_REQUIRED", "Please choose a trainer.");
  }

  const next = clone(enrollment);
  next.trainerId = trainerId;
  next.trainerName = trainerName || null;
  next.updatedAt = now;

  log(next, { action: "trainer-set", status: next.status, trainerId, at: now, by });

  return { enrollment: next, leadStatus: null };
}

// Customer wants out (or something went wrong): sends the package to the admin
// refund queue. The amount and the actual refund are decided later by admin.
export function applyRefundReview(enrollment, { reason, by = "Sales", now = new Date() }) {
  if (!["Trial", "Active"].includes(enrollment.status)) {
    throw new RuleError(
      "CANNOT_REQUEST_REFUND",
      "A refund review can only be requested for a trial or active package."
    );
  }

  const cleanReason = cleanText(reason);

  if (!cleanReason) {
    throw new RuleError("REASON_REQUIRED", "Please give a reason for the refund review.");
  }

  const next = clone(enrollment);
  next.status = "Refund Review";
  next.refund = {
    status: "Review",
    reason: cleanReason,
    requestedAt: now,
    requestedBy: by,
  };
  next.updatedAt = now;

  log(next, {
    action: "refund-review-requested",
    status: "Refund Review",
    reason: cleanReason,
    at: now,
    by,
  });

  return { enrollment: next, leadStatus: LEAD_STATUS_FOR.refundReview };
}

/* ------------------------------- refunds ------------------------------- */

// Step 1: admin starts a refund. Moves the refund to "Processing" BEFORE money is sent,
// and the database version check means a double click can only start it once.
// amount is in paise, and can never exceed what the customer paid.
export function applyRefundStart(
  enrollment,
  { amountPaise, paidAmountPaise, note = "", by = "Admin", now = new Date() }
) {
  if (enrollment.status !== "Refund Review") {
    throw new RuleError("NOT_IN_REFUND_REVIEW", "This package is not waiting for a refund decision.");
  }

  const refundStatus = enrollment.refund?.status;

  if (refundStatus !== "Review" && refundStatus !== "Failed") {
    throw new RuleError(
      "REFUND_NOT_STARTABLE",
      refundStatus === "Processing"
        ? "A refund is already being processed."
        : "This refund cannot be started."
    );
  }

  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new RuleError("INVALID_AMOUNT", "Enter a refund amount greater than zero.");
  }

  if (!Number.isInteger(paidAmountPaise) || amountPaise > paidAmountPaise) {
    throw new RuleError(
      "AMOUNT_TOO_HIGH",
      "The refund cannot be more than the customer paid."
    );
  }

  const next = clone(enrollment);
  next.refund = {
    ...next.refund,
    status: "Processing",
    amount: amountPaise,
    adminNote: cleanText(note),
    startedAt: now,
    startedBy: by,
    error: null,
  };
  next.updatedAt = now;

  log(next, {
    action: "refund-started",
    status: next.status,
    amount: amountPaise,
    at: now,
    by,
  });

  return { enrollment: next, leadStatus: null };
}

// Step 2: record what the payment gateway said.
export function applyRefundResult(
  enrollment,
  { ok, razorpayRefundId = "", error = "", by = "Admin", now = new Date() }
) {
  if (enrollment.refund?.status !== "Processing") {
    throw new RuleError("NO_REFUND_IN_PROGRESS", "No refund is being processed for this package.");
  }

  const next = clone(enrollment);

  if (ok) {
    next.status = "Refunded";
    next.refund = {
      ...next.refund,
      status: "Processed",
      razorpayRefundId,
      processedAt: now,
      processedBy: by,
      error: null,
    };
  } else {
    // Money did not move: stay in Refund Review so admin can retry.
    next.refund = {
      ...next.refund,
      status: "Failed",
      error: cleanText(error, 300) || "Refund failed.",
    };
  }

  next.updatedAt = now;

  log(next, {
    action: ok ? "refund-processed" : "refund-failed",
    status: next.status,
    amount: next.refund.amount,
    razorpayRefundId: ok ? razorpayRefundId : undefined,
    error: ok ? undefined : next.refund.error,
    at: now,
    by,
  });

  return {
    enrollment: next,
    leadStatus: ok ? LEAD_STATUS_FOR.refunded : null,
  };
}

// Instead of refunding, admin may decide to give the customer more trainer attempts
// (for example one more after three rejections). Only before money has moved.
export function applyReopenTrial(
  enrollment,
  { extraAttempts = 1, reason, by = "Admin", now = new Date() }
) {
  if (enrollment.status !== "Refund Review") {
    throw new RuleError("NOT_IN_REFUND_REVIEW", "This package is not waiting for a refund decision.");
  }

  if (enrollment.refund?.status === "Processing" || enrollment.refund?.status === "Processed") {
    throw new RuleError("REFUND_IN_PROGRESS", "A refund has already been started for this package.");
  }

  const cleanReason = cleanText(reason);

  if (!cleanReason) {
    throw new RuleError("REASON_REQUIRED", "Please give a reason.");
  }

  const extra = Number(extraAttempts);

  if (!Number.isInteger(extra) || extra < 1 || extra > 3) {
    throw new RuleError("INVALID_EXTRA_ATTEMPTS", "Extra attempts must be between 1 and 3.");
  }

  const next = clone(enrollment);
  next.status = "Trial";
  next.maxAttempts = (next.maxAttempts || DEFAULT_MAX_TRAINER_ATTEMPTS) + extra;
  next.refund = null;
  next.updatedAt = now;

  log(next, {
    action: "trial-reopened",
    status: "Trial",
    extraAttempts: extra,
    reason: cleanReason,
    at: now,
    by,
  });

  return { enrollment: next, leadStatus: LEAD_STATUS_FOR.trialReopened };
}
