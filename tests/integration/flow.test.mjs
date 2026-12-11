import test from "node:test";
import assert from "node:assert/strict";
import { dbStore } from "./fakedb.mjs";

const { createLead, getLeadByLeadId, setLeadCustomerType, updateLeadStatus } = await import("@/lib/models/lead");
const E = await import("@/lib/models/enrollment");
const { createDemoBooking, isSlotClashError } = await import("@/lib/models/demoBooking");
const { checkCanStartAttempt } = await import("@/lib/enrollmentRules");

const base = { name: "Asha Rao", phone: "9876543210", email: "asha@x.com", address: "Panipat 132103", pinCode: "132103",
  goal: "Weight loss", slots: [], packageSlug: "yoga", packageName: "Yoga", packageType: "main",
  paymentStatus: "paid", amount: 1000000, currency: "INR" };

// the "yoga" package, so sessions can be read ("8 Sessions" -> 8)
await (await (await import("@/lib/db")).getDb()).collection("packages").insertOne({ slug: "yoga", type: "main", active: true, sessions: "8 Sessions", price: 10000 });

async function newMainLead(over = {}) {
  const { leadId } = await createLead({ ...base, ...over });
  if ((over.packageType ?? base.packageType) === "main" && !over.onboardingStatus) {
    const db = await (await import("@/lib/db")).getDb();
    await db.collection("leads").updateOne({ leadId }, { $set: { onboardingStatus: "complete" } });
  }
  return getLeadByLeadId(leadId);
}
const leadStatus = async (id) => (await getLeadByLeadId(id)).status;
const intro = async (lead, enr, trainerId, date) =>
  createDemoBooking({ leadId: lead.leadId, kind: "intro", enrollmentId: enr.enrollmentId, trainerId, trainerName: trainerId, date, time: "10:00",
    customerName: lead.name, status: "Waiting for Trainer", paymentStatus: "Paid" });

test("new lead gets customerType/startMode/enrollmentId defaults", async () => {
  const lead = await newMainLead({ phone: "9000000001", email: "n1@x.com" });
  assert.equal(lead.customerType, "new");
  assert.equal(lead.startMode, null);
  assert.equal(lead.enrollmentId, null);
});

test("full trial flow: reject, reject, approve third -> Package Active", async () => {
  const lead = await newMainLead({ phone: "9000000002", email: "n2@x.com" });
  await setLeadCustomerType(lead.leadId, "new", "u1", "Sales One", { adminOverride: true, reason: "test" });
  assert.equal((await getLeadByLeadId(lead.leadId)).startMode, "trial");

  const { enrollment: enr, created } = await E.createEnrollmentForLead(await getLeadByLeadId(lead.leadId), { byName: "Sales One" });
  assert.equal(created, true);
  assert.equal(enr.status, "Trial");
  assert.equal(enr.sessionsTotal, 8);
  assert.equal((await getLeadByLeadId(lead.leadId)).enrollmentId, enr.enrollmentId);

  // idempotent
  const again = await E.createEnrollmentForLead(await getLeadByLeadId(lead.leadId));
  assert.equal(again.created, false);
  assert.equal(again.enrollment.enrollmentId, enr.enrollmentId);

  // customer type can't change once an enrollment exists
  await assert.rejects(() => setLeadCustomerType(lead.leadId, "returning", "u1", "S", { adminOverride: true, reason: "test" }), /ENROLLMENT_EXISTS/);

  let current = enr;
  for (const [i, t] of ["tA", "tB"].entries()) {
    assert.equal(checkCanStartAttempt(current, t).ok, true);
    const { bookingId } = await intro(lead, enr, t, `2099-01-0${i + 1}`);
    const r = await E.startTrialAttempt(enr.enrollmentId, { trainerId: t, trainerName: t, bookingId, byName: "Sales One" });
    assert.equal(await leadStatus(lead.leadId), "Intro Scheduled");
    const o = await E.recordAttemptOutcome(enr.enrollmentId, { bookingId, outcome: "rejected", reason: "not a fit", byName: "Sales One" });
    assert.equal(o.warning, "");
    assert.equal(await leadStatus(lead.leadId), "Trainer Change");
    current = o.enrollment;
  }
  assert.equal(checkCanStartAttempt(current, "tA").ok, false); // already tried

  const { bookingId } = await intro(lead, enr, "tC", "2099-01-09");
  await E.startTrialAttempt(enr.enrollmentId, { trainerId: "tC", trainerName: "tC", bookingId, byName: "S" });
  const done = await E.recordAttemptOutcome(enr.enrollmentId, { bookingId, outcome: "approved", byName: "S" });
  assert.equal(done.enrollment.status, "Active");
  assert.equal(done.enrollment.trainerId, "tC");
  assert.equal(await leadStatus(lead.leadId), "Package Active");
  assert.equal(done.enrollment.version, 6); // 3 attempts x (start + verdict)
});

test("3 rejections -> Refund Review on both enrollment and lead", async () => {
  const lead = await newMainLead({ phone: "9000000003", email: "n3@x.com" });
  const { enrollment: enr } = await E.createEnrollmentForLead(lead, { startMode: "trial" });
  let last;
  for (const [i, t] of ["t1", "t2", "t3"].entries()) {
    const { bookingId } = await intro(lead, enr, t, `2099-02-0${i + 1}`);
    await E.startTrialAttempt(enr.enrollmentId, { trainerId: t, trainerName: t, bookingId, byName: "S" });
    last = await E.recordAttemptOutcome(enr.enrollmentId, { bookingId, outcome: "rejected", byName: "S" });
  }
  assert.equal(last.enrollment.status, "Refund Review");
  assert.equal(await leadStatus(lead.leadId), "Refund Review");
});

test("returning customer: direct start -> Active, lead Package Active, no trial", async () => {
  const lead = await newMainLead({ phone: "9000000004", email: "n4@x.com" });
  await setLeadCustomerType(lead.leadId, "returning", "u1", "S", { adminOverride: true, reason: "test" });
  const { enrollment } = await E.createEnrollmentForLead(await getLeadByLeadId(lead.leadId), { trainer: { trainerId: "tOld", trainerName: "Old" } });
  assert.equal(enrollment.status, "Active");
  assert.equal(enrollment.startMode, "direct");
  assert.equal(enrollment.trainerId, "tOld");
  assert.equal(await leadStatus(lead.leadId), "Package Active");
  const u = await E.recordSessionUsed(enrollment.enrollmentId, { byName: "S" });
  assert.equal(u.enrollment.sessionsUsed, 1);
});

test("two people recording feedback at once: only one wins", async () => {
  const lead = await newMainLead({ phone: "9000000005", email: "n5@x.com" });
  const { enrollment: enr } = await E.createEnrollmentForLead(lead, { startMode: "trial" });
  const { bookingId } = await intro(lead, enr, "tX", "2099-03-01");
  await E.startTrialAttempt(enr.enrollmentId, { trainerId: "tX", trainerName: "tX", bookingId, byName: "S" });
  const results = await Promise.allSettled([
    E.recordAttemptOutcome(enr.enrollmentId, { bookingId, outcome: "approved", byName: "A" }),
    E.recordAttemptOutcome(enr.enrollmentId, { bookingId, outcome: "rejected", byName: "B" }),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.filter((r) => r.status === "rejected").length, 1);
});

test("guards: unpaid lead, demo package lead, non-main", async () => {
  const unpaid = await newMainLead({ phone: "9000000006", email: "n6@x.com", paymentStatus: "pending" });
  await assert.rejects(() => E.createEnrollmentForLead(unpaid), (e) => e.code === "LEAD_NOT_PAID");
  const demo = await newMainLead({ phone: "9000000007", email: "n7@x.com", packageType: "demo" });
  await assert.rejects(() => E.createEnrollmentForLead(demo), (e) => e.code === "NOT_MAIN_PACKAGE");
});

test("manual status dropdown cannot set system-only statuses", async () => {
  const lead = await newMainLead({ phone: "9000000008", email: "n8@x.com" });
  for (const s of ["Package Active", "Refund Review", "Refunded"]) await assert.rejects(() => updateLeadStatus(lead.leadId, s, "me"), /Invalid status/);
  const ok = await updateLeadStatus(lead.leadId, "Awaiting Feedback", "me");
  assert.equal(ok.status, "Awaiting Feedback");
});

test("demo booking: payment copied, one live demo per lead, kind rules", async () => {
  const lead = await newMainLead({ phone: "9000000009", email: "n9@x.com", packageType: "demo", slots: [] });
  const b = { leadId: lead.leadId, trainerId: "tD", trainerName: "D", date: "2099-04-01", time: "09:00", customerName: "x", paymentStatus: "Paid" };
  const first = await createDemoBooking(b);
  assert.match(first.bookingId, /^DB-/);
  await assert.rejects(() => createDemoBooking({ ...b, time: "11:00" }), (e) => e.message === "DEMO_ALREADY_EXISTS");
  await assert.rejects(() => createDemoBooking({ ...b, leadId: "L2", kind: "intro" }), /ENROLLMENT_REQUIRED/);
  await assert.rejects(() => createDemoBooking({ ...b, leadId: "L3", kind: "bogus" }), /Invalid booking kind/);
  const stored = dbStore.demoBookings.docs.find((d) => d.bookingId === first.bookingId);
  assert.equal(stored.kind, "demo");
  assert.equal(stored.paymentStatus, "Paid");
});

test("double booking: DB index stops a simultaneous confirmed clash, mapped to a friendly error", async () => {
  const mk = (leadId) => ({ leadId, trainerId: "tZ", trainerName: "Z", date: "2099-05-01", time: "08:00", customerName: "c", status: "Confirmed", paymentStatus: "Paid" });
  await createDemoBooking(mk("LA"));
  // app-level check
  await assert.rejects(() => createDemoBooking(mk("LB")), (e) => e.message === "TRAINER_ALREADY_BOOKED");
  // DB-level: bypass the app check by inserting directly, as a race would
  const col = dbStore.demoBookings;
  await assert.rejects(
    () => col.insertOne({ bookingId: "X", leadId: "LC", trainerId: "tZ", date: "2099-05-01", time: "08:00", status: "Confirmed" }),
    (e) => isSlotClashError(e)
  );
  // a Waiting booking at the same slot is fine (not Confirmed)
  await col.insertOne({ bookingId: "Y", leadId: "LD", trainerId: "tZ", date: "2099-05-01", time: "08:00", status: "Waiting for Trainer" });
});
