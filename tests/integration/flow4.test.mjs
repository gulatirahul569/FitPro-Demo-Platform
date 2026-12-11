import test from "node:test";
import assert from "node:assert/strict";
import { dbStore, getDb } from "./fakedb.mjs";

const { createLead, getLeadByLeadId, addLeadSlot } = await import("@/lib/models/lead");
const E = await import("@/lib/models/enrollment");
const { scheduleEnrollmentSession } = await import("@/lib/models/enrollmentSessions");
const { getSelectableSlots } = await import("@/lib/preferredSlots");

const db = await getDb();
for (const id of ["t1", "t2"]) await db.collection("trainerProfiles").insertOne({ userId: id, name: `Trainer ${id}`, isListed: true });
await db.collection("packages").insertOne({ slug: "yoga4", type: "main", active: true, sessions: "4 Sessions", price: 5000 });

const user = { id: "sales1", name: "Sales One" };
const CUSTOMER_TIMES = [
  { priority: 1, date: "2099-08-10", time: "17:00" },
  { priority: 2, date: "2099-08-11", time: "09:00" },
  { priority: 3, date: "2099-08-12", time: "18:30" },
];

let n = 0;
async function lead(over = {}) {
  n++;
  const { leadId } = await createLead({ name: `Cust ${n}`, phone: `92000000${String(n).padStart(2, "0")}`, email: `s${n}@x.com`,
    address: "Panipat", pinCode: "132103", goal: "Weight loss", slots: CUSTOMER_TIMES, packageSlug: "yoga4", packageName: "Yoga 4",
    packageType: "main", paymentStatus: "paid", amount: 500000, currency: "INR", ...over });
  await db.collection("leads").updateOne({ leadId }, { $set: { onboardingStatus: "complete" } });
  return getLeadByLeadId(leadId);
}

test("the lead keeps the three times the customer gave", async () => {
  const l = await lead();
  assert.equal(getSelectableSlots(l.slots, { now: new Date("2099-01-01") }).length, 3);
});

test("intro session: only the customer's times are accepted, by the server", async () => {
  const l = await lead();
  const { enrollment } = await E.createEnrollmentForLead(l, { startMode: "trial" });
  const before = dbStore.demoBookings?.docs.length || 0;

  // a time the customer never asked for
  await assert.rejects(
    () => scheduleEnrollmentSession({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: "2099-08-20", time: "10:00", user }),
    (e) => e.code === "SLOT_NOT_PREFERRED" && /times the customer asked for/.test(e.message)
  );
  assert.equal(dbStore.demoBookings?.docs.length || 0, before); // nothing was created

  // one of the three works
  const ok = await scheduleEnrollmentSession({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: "2099-08-11", time: "09:00", user });
  assert.equal(ok.kind, "intro");
  assert.equal(ok.booking.date, "2099-08-11");
});

test("when every customer time has passed, sales can add one the customer agreed to", async () => {
  const l = await lead({ slots: [{ priority: 1, date: "2020-01-01", time: "10:00" }] }); // all in the past
  assert.equal(getSelectableSlots(l.slots).length, 0); // the dropdown would be empty

  const { enrollment } = await E.createEnrollmentForLead(l, { startMode: "trial" });
  await assert.rejects(
    () => scheduleEnrollmentSession({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: "2099-09-01", time: "10:00", user }),
    (e) => e.code === "SLOT_NOT_PREFERRED"
  );

  const updated = await addLeadSlot(l.leadId, { date: "2099-09-01", time: "10:00" }, user.id, user.name);
  assert.equal(updated.slots.at(-1).addedBySales, true);
  assert.equal(updated.slots.at(-1).priority, 2);
  assert.match(updated.callNotes.at(-1).text, /customer agreed to/);

  assert.equal(getSelectableSlots(updated.slots).length, 1); // now offered in the dropdown
  const ok = await scheduleEnrollmentSession({ enrollmentId: enrollment.enrollmentId, trainerId: "t1", date: "2099-09-01", time: "10:00", user });
  assert.equal(ok.booking.date, "2099-09-01");
});

test("adding a time is validated: real, future, not a repeat, and capped", async () => {
  const l = await lead();
  await assert.rejects(() => addLeadSlot(l.leadId, { date: "2099-02-30", time: "10:00" }, "s", "S"), /INVALID_SLOT/);
  await assert.rejects(() => addLeadSlot(l.leadId, { date: "2000-01-01", time: "10:00" }, "s", "S"), /SLOT_IN_PAST/);
  await assert.rejects(() => addLeadSlot(l.leadId, { date: "2099-08-10", time: "17:00" }, "s", "S"), /SLOT_EXISTS/);
  assert.equal(await addLeadSlot("NO-SUCH-LEAD", { date: "2099-10-01", time: "10:00" }, "s", "S"), null);

  for (let i = 1; i <= 5; i++) await addLeadSlot(l.leadId, { date: `2099-10-0${i}`, time: "10:00" }, "s", "S"); // 3 + 5 = 8
  await assert.rejects(() => addLeadSlot(l.leadId, { date: "2099-10-09", time: "10:00" }, "s", "S"), /TOO_MANY_SLOTS/);
});

test("package sessions are not limited to the customer's first three times", async () => {
  const l = await lead();
  const { enrollment } = await E.createEnrollmentForLead(l, { startMode: "direct", trainer: { trainerId: "t2", trainerName: "Trainer t2" } });
  const s = await scheduleEnrollmentSession({ enrollmentId: enrollment.enrollmentId, trainerId: "t2", date: "2099-11-15", time: "06:30", user });
  assert.equal(s.kind, "package-session");
  assert.equal(s.booking.date, "2099-11-15");
});

/* ---------- international phone numbers (the booking form now has a country picker) ---------- */
const { whatsappLink, leadDialNumber } = await import("@/lib/customerMessages");

test("phone: new leads keep the international number, old leads still work", async () => {
  const intl = await lead({ phone: "501234567", phoneE164: "+971501234567", phoneCountry: "AE" });
  assert.equal(intl.phoneE164, "+971501234567");
  assert.equal(leadDialNumber(intl), "+971501234567");

  const old = await lead({ phone: "9876543210" }); // no phoneE164, like leads from before
  assert.equal(leadDialNumber(old), "+919876543210");

  assert.equal(leadDialNumber({ phone: "123" }), ""); // nothing usable
});

test("phone: WhatsApp link uses the right country code", () => {
  assert.match(whatsappLink("+971501234567", "Hi"), /^https:\/\/wa\.me\/971501234567\?text=Hi$/);
  assert.match(whatsappLink("+14155550123", "Hi there"), /^https:\/\/wa\.me\/14155550123\?text=Hi%20there$/);
  assert.match(whatsappLink("9876543210", "Hi"), /^https:\/\/wa\.me\/919876543210/); // old style stays India
  assert.equal(whatsappLink("", "Hi"), "");
  assert.equal(whatsappLink("+12", "Hi"), "");
});

test("phone: bookings copy the full international number for the trainer", async () => {
  const l = await lead({ phone: "501234567", phoneE164: "+971501234567", phoneCountry: "AE" });
  const { enrollment } = await E.createEnrollmentForLead(l, { startMode: "trial" });
  const r = await scheduleEnrollmentSession({ enrollmentId: enrollment.enrollmentId, trainerId: "t2", date: "2099-08-10", time: "17:00", user });
  assert.equal(r.booking.customerPhone, "+971501234567");
});
