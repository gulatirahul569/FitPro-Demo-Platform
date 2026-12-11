import test from "node:test";
import assert from "node:assert/strict";
import { dbStore, getDb } from "./fakedb.mjs";

const { createLead, getLeadByLeadId } = await import("@/lib/models/lead");
const E = await import("@/lib/models/enrollment");
const { scheduleEnrollmentSession } = await import("@/lib/models/enrollmentSessions");
const { syncAfterBookingChange } = await import("@/lib/models/pipelineSync");
const { updateDemoBookingStatus, getDemoBookingByBookingId } = await import("@/lib/models/demoBooking");

const db = await getDb();
for (const id of ["t1", "t2", "t3", "t4"]) await db.collection("trainerProfiles").insertOne({ userId: id, name: `Trainer ${id}`, isListed: true });
await db.collection("trainerProfiles").insertOne({ userId: "hidden", name: "Hidden", isListed: false });
await db.collection("packages").insertOne({ slug: "mini", type: "main", active: true, sessions: "2 Sessions", price: 5000 });

// Intro sessions must use one of the customer's preferred times, so these older tests first
// add the time they are about to book to the customer's list. (flow4 tests the rule itself.)
const realSchedule = scheduleEnrollmentSession;
async function sched(args) {
  const enr = await E.getEnrollmentById(args.enrollmentId);
  if (enr && args.date && args.time) {
    await db.collection("leads").updateOne({ leadId: enr.leadId }, { $push: { slots: { priority: 9, date: args.date, time: args.time } } });
  }
  return realSchedule(args);
}

const user = { id: "sales1", name: "Sales One" };
let n = 0;
async function mainLead(over = {}) {
  n++;
  const { leadId } = await createLead({ name: `Cust ${n}`, phone: `91000000${String(n).padStart(2, "0")}`, email: `c${n}@x.com`,
    address: "Panipat", pinCode: "132103", goal: "Weight loss", slots: [], packageSlug: "mini", packageName: "Mini", packageType: "main",
    paymentStatus: "paid", amount: 500000, currency: "INR", ...over });
  // mark paid with a payment id & complete onboarding, like Razorpay + onboarding do
  await db.collection("leads").updateOne(
    { leadId },
    { $set: { razorpayPaymentId: `pay_${n}`, paymentStatus: "paid", onboardingStatus: "complete" } }
  );
  return getLeadByLeadId(leadId);
}
const day = (i) => `2099-06-${String(10 + i).padStart(2, "0")}`;
const leadStatus = async (id) => (await getLeadByLeadId(id)).status;

// helper: change a booking's status the way the routes do, then sync the pipeline
async function move(bookingId, status) {
  const before = await getDemoBookingByBookingId(bookingId);
  const booking = await updateDemoBookingStatus(bookingId, status, user.id, user.name);
  return syncAfterBookingChange({ booking, previousStatus: before.status, by: user.id, byName: user.name });
}

test("schedule intro: booking + attempt + lead status; rotation guards", async () => {
  const lead = await mainLead();
  const { enrollment } = await E.createEnrollmentForLead(lead, { startMode: "trial" });

  const r = await sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: day(1), time: "10:00", user });
  assert.equal(r.kind, "intro");
  assert.equal(r.booking.status, "Waiting for Trainer");
  assert.equal(r.booking.attemptNumber, 1);
  assert.equal(r.booking.paymentStatus, "Paid");
  assert.equal(await leadStatus(lead.leadId), "Intro Scheduled");

  await assert.rejects(() => sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t2", date: day(2), time: "10:00", user }), (e) => e.code === "ATTEMPT_OPEN");
  await assert.rejects(() => sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t2", date: "2000-01-01", time: "10:00", user }), (e) => e.code === "ATTEMPT_OPEN" || e.code === "SLOT_IN_PAST");
});

test("past slot and unlisted trainer are rejected before anything is saved", async () => {
  const lead = await mainLead();
  const { enrollment } = await E.createEnrollmentForLead(lead, { startMode: "trial" });
  const before = dbStore.demoBookings.docs.length;
  await assert.rejects(() => sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: "2000-01-01", time: "10:00", user }), (e) => e.code === "SLOT_IN_PAST");
  await assert.rejects(() => sched({ enrollmentId: enrollment.enrollmentId, trainerId: "hidden", date: day(3), time: "10:00", user }), (e) => e.code === "TRAINER_NOT_AVAILABLE");
  await assert.rejects(() => sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: "2099-02-30", time: "10:00", user }), (e) => e.code === "INVALID_SLOT");
  assert.equal(dbStore.demoBookings.docs.length, before); // nothing left behind
});

test("trainer declines an intro: attempt freed (not counted), lead -> Availability Check, same trainer allowed later", async () => {
  const lead = await mainLead();
  const { enrollment } = await E.createEnrollmentForLead(lead, { startMode: "trial" });
  const { booking } = await sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: day(4), time: "09:00", user });

  const warning = await move(booking.bookingId, "Declined by Trainer");
  assert.equal(warning, "");
  const enr = await E.getEnrollmentById(enrollment.enrollmentId);
  assert.equal(enr.attempts[0].status, "Trainer Declined");
  assert.equal(enr.status, "Trial");
  assert.equal(await leadStatus(lead.leadId), "Availability Check");

  // same trainer, another day: fine, and it is still attempt number 1
  const again = await sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: day(5), time: "09:00", user });
  assert.equal(again.booking.attemptNumber, 1);
});

test("confirmed -> completed -> approved: lead follows every step, package becomes Active", async () => {
  const lead = await mainLead();
  const { enrollment } = await E.createEnrollmentForLead(lead, { startMode: "trial" });
  const { booking } = await sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t2", date: day(6), time: "09:00", user });

  await move(booking.bookingId, "Confirmed");
  assert.equal(await leadStatus(lead.leadId), "Intro Scheduled");
  await move(booking.bookingId, "Completed");
  assert.equal(await leadStatus(lead.leadId), "Awaiting Feedback");

  const done = await E.recordAttemptOutcome(enrollment.enrollmentId, { bookingId: booking.bookingId, outcome: "approved", byName: "Sales One" });
  assert.equal(done.enrollment.status, "Active");
  assert.equal(done.enrollment.trainerId, "t2");
  assert.equal(await leadStatus(lead.leadId), "Package Active");

  // a late change on the old booking must NOT pull the lead back
  await move(booking.bookingId, "Cancelled");
  assert.equal(await leadStatus(lead.leadId), "Package Active");
});

test("package sessions: fixed trainer, capped by what is left, counted once, completes the package", async () => {
  const lead = await mainLead();
  const { enrollment } = await E.createEnrollmentForLead(lead, { startMode: "direct", trainer: { trainerId: "t3", trainerName: "Trainer t3" } });
  assert.equal(enrollment.sessionsTotal, 2);

  const s1 = await sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t4", date: day(7), time: "07:00", user });
  assert.equal(s1.kind, "package-session");
  assert.equal(s1.booking.trainerId, "t3"); // the package's trainer wins over the form value
  const s2 = await sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t3", date: day(8), time: "07:00", user });
  await assert.rejects(() => sched({ enrollmentId: enrollment.enrollmentId, trainerId: "t3", date: day(9), time: "07:00", user }), (e) => e.code === "ALL_SESSIONS_SCHEDULED");

  await move(s1.booking.bookingId, "Confirmed");
  await move(s1.booking.bookingId, "Completed");
  assert.equal((await E.getEnrollmentById(enrollment.enrollmentId)).sessionsUsed, 1);

  // syncing the same Completed state again must not count twice
  const again = await getDemoBookingByBookingId(s1.booking.bookingId);
  await syncAfterBookingChange({ booking: again, previousStatus: "Completed", by: "x", byName: "x" });
  assert.equal((await E.getEnrollmentById(enrollment.enrollmentId)).sessionsUsed, 1);

  await move(s2.booking.bookingId, "Confirmed");
  await move(s2.booking.bookingId, "Completed");
  const fin = await E.getEnrollmentById(enrollment.enrollmentId);
  assert.equal(fin.status, "Completed");
  assert.equal(await leadStatus(lead.leadId), "Converted / Closed");
});

let refundDayOffset = 0;
async function toRefundReview(lead) {
  const base = 10 + refundDayOffset;
  refundDayOffset += 3; // every call uses fresh dates: the same trainer cannot be double booked
  const { enrollment } = await E.createEnrollmentForLead(lead, { startMode: "trial" });
  for (const [i, t] of ["t1", "t2", "t3"].entries()) {
    const { booking } = await sched({ enrollmentId: enrollment.enrollmentId, trainerId: t, date: `2098-01-${String(base + i).padStart(2, "0")}`, time: "11:00", user });
    await move(booking.bookingId, "Confirmed");
    await move(booking.bookingId, "Completed");
    await E.recordAttemptOutcome(enrollment.enrollmentId, { bookingId: booking.bookingId, outcome: "rejected", reason: "no", byName: "S" });
  }
  return enrollment.enrollmentId;
}

test("three rejections end in Refund Review; refund goes through, lead Refunded, no double refund", async () => {
  const lead = await mainLead();
  const id = await toRefundReview(lead);
  assert.equal((await E.getEnrollmentById(id)).status, "Refund Review");
  assert.equal(await leadStatus(lead.leadId), "Refund Review");

  const calls = [];
  const refund = async (paymentId, amount, meta) => { calls.push({ paymentId, amount, meta }); return { id: "rfnd_ok" }; };

  await assert.rejects(() => E.processRefund(id, { amountPaise: 500001, byName: "Admin" }, { refund }), (e) => e.code === "AMOUNT_TOO_HIGH");
  assert.equal(calls.length, 0); // gateway never touched for an invalid amount

  const res = await E.processRefund(id, { amountPaise: 450000, note: "less 1 session", byName: "Admin" }, { refund });
  assert.equal(res.ok, true);
  assert.equal(res.enrollment.status, "Refunded");
  assert.equal(res.enrollment.refund.razorpayRefundId, "rfnd_ok");
  assert.equal(await leadStatus(lead.leadId), "Refunded");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].paymentId, `pay_${n}`);
  assert.equal(calls[0].meta.enrollmentId, id);

  // second attempt is refused before the gateway is called
  await assert.rejects(() => E.processRefund(id, { amountPaise: 450000, byName: "Admin" }, { refund }), (e) => e.code === "NOT_IN_REFUND_REVIEW");
  assert.equal(calls.length, 1);
});

test("gateway failure keeps Refund Review (Failed) and a retry can succeed", async () => {
  const lead = await mainLead();
  const id = await toRefundReview(lead);

  const failing = async () => { throw { error: { description: "Insufficient balance" } }; };
  const res = await E.processRefund(id, { amountPaise: 500000, byName: "Admin" }, { refund: failing });
  assert.equal(res.ok, false);
  assert.match(res.error, /Insufficient balance/);
  const failed = await E.getEnrollmentById(id);
  assert.equal(failed.status, "Refund Review");
  assert.equal(failed.refund.status, "Failed");
  assert.equal(await leadStatus(lead.leadId), "Refund Review");

  const ok = await E.processRefund(id, { amountPaise: 500000, byName: "Admin" }, { refund: async () => ({ id: "rfnd_2" }) });
  assert.equal(ok.ok, true);
  assert.equal(ok.enrollment.status, "Refunded");
});

test("a refund needs a confirmed online payment", async () => {
  const lead = await mainLead();
  const id = await toRefundReview(lead);
  await db.collection("leads").updateOne({ leadId: lead.leadId }, { $set: { razorpayPaymentId: "" } });
  await assert.rejects(() => E.processRefund(id, { amountPaise: 100, byName: "A" }, { refund: async () => ({}) }), (e) => e.code === "NO_PAYMENT_TO_REFUND");
});

test("admin can reopen the trial after 3 rejections: a 4th trainer is allowed", async () => {
  const lead = await mainLead();
  const id = await toRefundReview(lead);
  const r = await E.reopenTrial(id, { extraAttempts: 1, reason: "Customer asked", byName: "Admin" });
  assert.equal(r.enrollment.status, "Trial");
  assert.equal(await leadStatus(lead.leadId), "Trainer Change");
  const s = await sched({ enrollmentId: id, trainerId: "t4", date: day(20), time: "11:00", user });
  assert.equal(s.booking.attemptNumber, 4);
  // t1 was rejected earlier and stays blocked
  await move(s.booking.bookingId, "Cancelled");
  await assert.rejects(() => sched({ enrollmentId: id, trainerId: "t1", date: day(15), time: "11:00", user }), (e) => e.code === "TRAINER_ALREADY_TRIED");
});

test("demo package: booking status changes drive the lead pipeline", async () => {
  const lead = await mainLead({ packageType: "demo", packageSlug: "demo-x", packageName: "Demo" });
  const { createDemoBooking } = await import("@/lib/models/demoBooking");
  const { bookingId } = await createDemoBooking({ leadId: lead.leadId, trainerId: "t1", trainerName: "T", date: day(22), time: "08:00", customerName: "x", status: "Waiting for Trainer", paymentStatus: "Paid" });
  let b = await getDemoBookingByBookingId(bookingId);
  await syncAfterBookingChange({ booking: b, previousStatus: null, by: "s", byName: "s" });
  assert.equal(await leadStatus(lead.leadId), "Demo Pending");
  await move(bookingId, "Confirmed");
  assert.equal(await leadStatus(lead.leadId), "Demo Confirmed");
  await move(bookingId, "Completed");
  assert.equal(await leadStatus(lead.leadId), "Demo Completed");
});
