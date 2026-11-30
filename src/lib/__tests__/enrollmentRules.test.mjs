// Run with:  npm test
import test from "node:test";
import assert from "node:assert/strict";

import {
  buildEnrollment,
  checkCanStartAttempt,
  applyStartAttempt,
  applyAttemptOutcome,
  applyAttemptEnded,
  applySessionUsed,
  applyRefundReview,
  applySetTrainer,
  applyRefundStart,
  applyRefundResult,
  applyReopenTrial,
  getBlockedTrainerIds,
  countRejections,
  attemptsRemaining,
  parseSessionCount,
  isRuleError,
} from "../enrollmentRules.js";

const lead = {
  leadId: "FP-260101-AAAAAA",
  name: "Asha",
  phone: "9876543210",
  email: "a@b.com",
  packageSlug: "yoga",
  packageName: "Yoga",
  amount: 1000000,
};

const fresh = (over = {}) =>
  buildEnrollment({
    enrollmentId: "EN-1",
    lead,
    startMode: "trial",
    sessionsTotal: 8,
    ...over,
  });

// schedule an attempt with a trainer; returns the new enrollment
const schedule = (e, trainerId, bookingId) =>
  applyStartAttempt(e, { trainerId, trainerName: trainerId.toUpperCase(), bookingId }).enrollment;

const throwsCode = (fn, code) =>
  assert.throws(fn, (err) => isRuleError(err) && err.code === code);

test("parseSessionCount reads the number from package text", () => {
  assert.equal(parseSessionCount("8 Sessions"), 8);
  assert.equal(parseSessionCount("1 Session"), 1);
  assert.equal(parseSessionCount("Monthly"), 0);
  assert.equal(parseSessionCount(undefined), 0);
});

test("new customer starts in Trial, returning customer starts Active", () => {
  assert.equal(fresh().status, "Trial");
  const direct = fresh({ startMode: "direct", trainer: { trainerId: "t9", trainerName: "T9" } });
  assert.equal(direct.status, "Active");
  assert.equal(direct.trainerId, "t9");
  throwsCode(() => fresh({ startMode: "weird" }), "INVALID_START_MODE");
});

test("happy path: first trainer approved -> Active with that trainer", () => {
  let e = schedule(fresh(), "t1", "B1");
  assert.equal(e.attempts[0].number, 1);

  const res = applyAttemptOutcome(e, { bookingId: "B1", outcome: "approved" });
  assert.equal(res.enrollment.status, "Active");
  assert.equal(res.enrollment.trainerId, "t1");
  assert.equal(res.leadStatus, "Package Active");
});

test("rejection moves to the next trainer and numbers attempts 1,2,3", () => {
  let e = schedule(fresh(), "t1", "B1");
  let r = applyAttemptOutcome(e, { bookingId: "B1", outcome: "rejected", reason: "late" });
  assert.equal(r.enrollment.status, "Trial");
  assert.equal(r.leadStatus, "Trainer Change");
  assert.equal(attemptsRemaining(r.enrollment), 2);

  e = schedule(r.enrollment, "t2", "B2");
  assert.equal(e.attempts[1].number, 2);
});

test("three customer rejections -> Refund Review", () => {
  let e = fresh();
  for (const [i, t] of ["t1", "t2", "t3"].entries()) {
    e = schedule(e, t, `B${i + 1}`);
    const r = applyAttemptOutcome(e, { bookingId: `B${i + 1}`, outcome: "rejected" });
    e = r.enrollment;
    if (i < 2) assert.equal(e.status, "Trial");
    else {
      assert.equal(e.status, "Refund Review");
      assert.equal(r.leadStatus, "Refund Review");
      assert.equal(e.refund.status, "Review");
    }
  }
  assert.equal(countRejections(e), 3);
  // no more attempts once in Refund Review
  throwsCode(() => schedule(e, "t4", "B4"), "NOT_IN_TRIAL");
});

test("a trainer the customer rejected (or is trying) cannot be assigned again", () => {
  let e = schedule(fresh(), "t1", "B1");
  throwsCode(() => schedule(e, "t2", "B2"), "ATTEMPT_OPEN"); // one open attempt at a time

  e = applyAttemptOutcome(e, { bookingId: "B1", outcome: "rejected" }).enrollment;
  assert.deepEqual(getBlockedTrainerIds(e), ["t1"]);
  throwsCode(() => schedule(e, "t1", "B2"), "TRAINER_ALREADY_TRIED");
  assert.equal(checkCanStartAttempt(e, "t2").ok, true);
});

test("trainer decline / no-show / cancel does NOT use up an attempt", () => {
  let e = schedule(fresh(), "t1", "B1");
  const r = applyAttemptEnded(e, { bookingId: "B1", status: "Trainer Declined", reason: "busy" });
  e = r.enrollment;

  assert.equal(r.leadStatus, null);
  assert.equal(countRejections(e), 0);
  assert.equal(attemptsRemaining(e), 3);
  assert.equal(e.status, "Trial");

  // same trainer may be tried again later (e.g. another day) because he declined
  assert.equal(checkCanStartAttempt(e, "t1").ok, true);
  // and the next attempt is still number 1
  e = schedule(e, "t1", "B2");
  assert.equal(e.attempts[1].number, 1);
});

test("feedback can only be recorded once, and only for a real intro session", () => {
  let e = schedule(fresh(), "t1", "B1");
  const done = applyAttemptOutcome(e, { bookingId: "B1", outcome: "rejected" }).enrollment;
  throwsCode(() => applyAttemptOutcome(done, { bookingId: "B1", outcome: "approved" }), "ATTEMPT_NOT_OPEN");
  throwsCode(() => applyAttemptOutcome(e, { bookingId: "NOPE", outcome: "approved" }), "ATTEMPT_NOT_FOUND");
  throwsCode(() => applyAttemptOutcome(e, { bookingId: "B1", outcome: "maybe" }), "INVALID_OUTCOME");
});

test("returning (direct) customers cannot start trial attempts", () => {
  const e = fresh({ startMode: "direct" });
  throwsCode(() => schedule(e, "t1", "B1"), "NOT_IN_TRIAL");
});

test("rules never mutate the enrollment they are given", () => {
  const e = fresh();
  const before = JSON.stringify(e);
  schedule(e, "t1", "B1");
  assert.equal(JSON.stringify(e), before);
});

test("sessions: counts up, completes at the total, never over-uses", () => {
  let e = fresh({ startMode: "direct", sessionsTotal: 2 });
  e = applySessionUsed(e).enrollment;
  assert.equal(e.sessionsUsed, 1);
  assert.equal(e.status, "Active");
  e = applySessionUsed(e).enrollment;
  assert.equal(e.status, "Completed");
  throwsCode(() => applySessionUsed(e), "NOT_ACTIVE");
  throwsCode(() => applySessionUsed(fresh()), "NOT_ACTIVE"); // still in Trial
});

test("refund review: needs a reason, only from Trial or Active", () => {
  const e = fresh();
  throwsCode(() => applyRefundReview(e, { reason: "  " }), "REASON_REQUIRED");
  const r = applyRefundReview(e, { reason: "Customer cancelled" });
  assert.equal(r.enrollment.status, "Refund Review");
  assert.equal(r.leadStatus, "Refund Review");
  throwsCode(() => applyRefundReview(r.enrollment, { reason: "again" }), "CANNOT_REQUEST_REFUND");
});

test("every change is written to history", () => {
  let e = schedule(fresh(), "t1", "B1");
  e = applyAttemptOutcome(e, { bookingId: "B1", outcome: "approved" }).enrollment;
  assert.deepEqual(
    e.history.map((h) => h.action),
    ["created", "attempt-scheduled", "attempt-approved"]
  );
});

/* ------------------------ added in the pipeline stream ------------------------ */

// Puts an enrollment into Refund Review by rejecting 3 trainers.
const inRefundReview = () => {
  let e = fresh();
  for (const [i, t] of ["t1", "t2", "t3"].entries()) {
    e = schedule(e, t, `B${i + 1}`);
    e = applyAttemptOutcome(e, { bookingId: `B${i + 1}`, outcome: "rejected" }).enrollment;
  }
  return e;
};

test("finishing the last session completes the package and closes the lead", () => {
  let e = fresh({ startMode: "direct", sessionsTotal: 1 });
  const r = applySessionUsed(e);
  assert.equal(r.enrollment.status, "Completed");
  assert.equal(r.leadStatus, "Converted / Closed");
  // an earlier session does not touch the lead
  const mid = applySessionUsed(fresh({ startMode: "direct", sessionsTotal: 3 }));
  assert.equal(mid.leadStatus, null);
});

test("direct-start trainer can be set once, only on an active package", () => {
  const e = fresh({ startMode: "direct" });
  const set = applySetTrainer(e, { trainerId: "t5", trainerName: "T5" }).enrollment;
  assert.equal(set.trainerId, "t5");
  throwsCode(() => applySetTrainer(set, { trainerId: "t6" }), "TRAINER_ALREADY_SET");
  throwsCode(() => applySetTrainer(fresh(), { trainerId: "t5" }), "NOT_ACTIVE");
  throwsCode(() => applySetTrainer(e, {}), "TRAINER_REQUIRED");
});

test("refund: amount is validated and cannot exceed what was paid", () => {
  const e = inRefundReview();
  const paid = 1000000;
  throwsCode(() => applyRefundStart(e, { amountPaise: 0, paidAmountPaise: paid }), "INVALID_AMOUNT");
  throwsCode(() => applyRefundStart(e, { amountPaise: 12.5, paidAmountPaise: paid }), "INVALID_AMOUNT");
  throwsCode(() => applyRefundStart(e, { amountPaise: paid + 1, paidAmountPaise: paid }), "AMOUNT_TOO_HIGH");
  throwsCode(() => applyRefundStart(fresh(), { amountPaise: 100, paidAmountPaise: paid }), "NOT_IN_REFUND_REVIEW");
});

test("refund: success marks Refunded and the lead Refunded; double start is blocked", () => {
  const e = inRefundReview();
  const started = applyRefundStart(e, { amountPaise: 900000, paidAmountPaise: 1000000, note: "less 1 session" });
  assert.equal(started.enrollment.refund.status, "Processing");
  assert.equal(started.enrollment.status, "Refund Review"); // money has not moved yet
  throwsCode(
    () => applyRefundStart(started.enrollment, { amountPaise: 900000, paidAmountPaise: 1000000 }),
    "REFUND_NOT_STARTABLE"
  );

  const done = applyRefundResult(started.enrollment, { ok: true, razorpayRefundId: "rfnd_1" });
  assert.equal(done.enrollment.status, "Refunded");
  assert.equal(done.enrollment.refund.status, "Processed");
  assert.equal(done.enrollment.refund.razorpayRefundId, "rfnd_1");
  assert.equal(done.leadStatus, "Refunded");
});

test("refund: a gateway failure stays in Refund Review and can be retried", () => {
  const started = applyRefundStart(inRefundReview(), { amountPaise: 500000, paidAmountPaise: 1000000 }).enrollment;
  const failed = applyRefundResult(started, { ok: false, error: "Insufficient balance" });
  assert.equal(failed.enrollment.status, "Refund Review");
  assert.equal(failed.enrollment.refund.status, "Failed");
  assert.equal(failed.leadStatus, null);
  // retry is allowed after a failure
  const retry = applyRefundStart(failed.enrollment, { amountPaise: 500000, paidAmountPaise: 1000000 });
  assert.equal(retry.enrollment.refund.status, "Processing");
  throwsCode(() => applyRefundResult(fresh(), { ok: true }), "NO_REFUND_IN_PROGRESS");
});

test("admin can reopen the trial instead of refunding: one more trainer", () => {
  const e = inRefundReview();
  throwsCode(() => applyReopenTrial(e, { reason: " " }), "REASON_REQUIRED");
  throwsCode(() => applyReopenTrial(e, { reason: "ok", extraAttempts: 9 }), "INVALID_EXTRA_ATTEMPTS");

  const r = applyReopenTrial(e, { reason: "Customer asked for one more try", extraAttempts: 1 });
  assert.equal(r.enrollment.status, "Trial");
  assert.equal(r.enrollment.maxAttempts, 4);
  assert.equal(r.enrollment.refund, null);
  assert.equal(r.leadStatus, "Trainer Change");

  // a fourth, different trainer is now allowed, the three rejected ones are still blocked
  assert.equal(checkCanStartAttempt(r.enrollment, "t4").ok, true);
  assert.equal(checkCanStartAttempt(r.enrollment, "t1").ok, false);

  // cannot reopen once a refund has started
  const started = applyRefundStart(e, { amountPaise: 100, paidAmountPaise: 1000000 }).enrollment;
  throwsCode(() => applyReopenTrial(started, { reason: "x" }), "REFUND_IN_PROGRESS");
});
