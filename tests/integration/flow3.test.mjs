import test from "node:test";
import assert from "node:assert/strict";
import { dbStore, getDb } from "./fakedb.mjs";

const N = await import("@/lib/models/notification");
const notif = await import("@/lib/notifications");

const db = await getDb();
const TRAINER_A = "a".repeat(24);
const TRAINER_B = "b".repeat(24);
await db.collection("users").insertOne({ _id: TRAINER_A, name: "Trainer A", email: "a@trainer.com", role: "trainer" });
await db.collection("users").insertOne({ _id: TRAINER_B, name: "Trainer B", email: "b@trainer.com", role: "trainer", settings: { emailNotifications: true, bookingNotifications: false } });

const sales1 = { id: "s1", role: "sales" };
const sales2 = { id: "s2", role: "sales" };
const admin = { id: "ad1", role: "admin" };
const trainerA = { id: TRAINER_A, role: "trainer" };
const trainerB = { id: TRAINER_B, role: "trainer" };

test("a notification needs exactly one audience and a title", async () => {
  await assert.rejects(() => N.createNotification({ title: "x" }), /either a userId or a role/);
  await assert.rejects(() => N.createNotification({ userId: "1", role: "sales", title: "x" }), /either a userId or a role/);
  await assert.rejects(() => N.createNotification({ role: "sales" }), /needs a title/);
});

test("team inbox: shared by sales, read state is per person, admin and trainers do not see it", async () => {
  await N.createNotification({ role: "sales", type: "new-lead", title: "New paid request: Asha", href: "/sales/leads/FP-1" });

  assert.equal(await N.countUnread(sales1), 1);
  assert.equal(await N.countUnread(sales2), 1);
  assert.equal(await N.countUnread(admin), 0);
  assert.equal(await N.countUnread(trainerA), 0);

  const [item] = await N.listNotifications(sales1);
  assert.equal(item.unread, true);
  assert.equal(item.readBy, undefined); // other people's ids never leave the server
  assert.equal(item.userId, undefined);

  assert.equal(await N.markRead(sales1, { id: item._id }), true);
  assert.equal(await N.countUnread(sales1), 0);
  assert.equal(await N.countUnread(sales2), 1); // sales2 has not seen it yet
  assert.equal((await N.listNotifications(sales1))[0].unread, false);
  assert.equal((await N.listNotifications(sales2))[0].unread, true);
});

test("personal notifications are private; nobody can mark someone else's as read", async () => {
  await N.createNotification({ userId: TRAINER_A, title: "New demo session request" });
  assert.equal(await N.countUnread(trainerA), 1);
  assert.equal(await N.countUnread(trainerB), 0);

  const [mine] = await N.listNotifications(trainerA);
  assert.equal(await N.markRead(trainerB, { id: mine._id }), false); // not B's notification
  assert.equal(await N.countUnread(trainerA), 1);
  assert.equal(await N.markRead(trainerA, { id: "not-an-id" }), false);

  await N.markRead(trainerA, { all: true });
  assert.equal(await N.countUnread(trainerA), 0);
});

test("delete: a personal alert is removed for real and changes the unread count", async () => {
  dbStore.notifications.docs.length = 0;
  await N.createNotification({ userId: TRAINER_A, title: "One" });
  await N.createNotification({ userId: TRAINER_A, title: "Two" });
  assert.equal(await N.countUnread(trainerA), 2);

  const [first] = await N.listNotifications(trainerA);
  assert.equal(await N.deleteNotification(trainerA, first._id), true);
  assert.equal((await N.listNotifications(trainerA)).length, 1);
  assert.equal(await N.countUnread(trainerA), 1);
  assert.equal(dbStore.notifications.docs.length, 1); // really gone from the database
  assert.equal(await N.deleteNotification(trainerA, first._id), false); // already deleted
});

test("delete: a team alert is hidden only for the person who deleted it", async () => {
  dbStore.notifications.docs.length = 0;
  await N.createNotification({ role: "sales", title: "New paid request: Asha" });

  const [item] = await N.listNotifications(sales1);
  assert.equal(await N.deleteNotification(sales1, item._id), true);

  assert.equal((await N.listNotifications(sales1)).length, 0);
  assert.equal(await N.countUnread(sales1), 0);

  // the rest of the team still has it, and it still exists in the database
  assert.equal((await N.listNotifications(sales2)).length, 1);
  assert.equal(await N.countUnread(sales2), 1);
  assert.equal(dbStore.notifications.docs.length, 1);

  // the audience in the browser data never includes who hid it
  assert.equal((await N.listNotifications(sales2))[0].hiddenBy, undefined);
});

test("delete: nobody can delete an alert that is not theirs", async () => {
  dbStore.notifications.docs.length = 0;
  await N.createNotification({ userId: TRAINER_A, title: "Private" });
  await N.createNotification({ role: "sales", title: "Team" });

  const [priv] = await N.listNotifications(trainerA);
  const [team] = await N.listNotifications(sales1);

  assert.equal(await N.deleteNotification(trainerB, priv._id), false); // another trainer
  assert.equal(await N.deleteNotification(admin, team._id), false); // admin is not in the sales inbox
  assert.equal(await N.deleteNotification(trainerA, team._id), false); // trainer is not in the sales inbox
  assert.equal(await N.deleteNotification(trainerA, "not-an-id"), false);

  assert.equal((await N.listNotifications(trainerA)).length, 1);
  assert.equal((await N.listNotifications(sales1)).length, 1);
});

test("clear all: empties my bell only", async () => {
  dbStore.notifications.docs.length = 0;
  await N.createNotification({ role: "sales", title: "Team 1" });
  await N.createNotification({ role: "sales", title: "Team 2" });
  await N.createNotification({ userId: TRAINER_A, title: "Mine" });
  await N.createNotification({ role: "admin", title: "Admin only" });

  await N.deleteAllNotifications(sales1);
  assert.equal((await N.listNotifications(sales1)).length, 0);
  assert.equal((await N.listNotifications(sales2)).length, 2); // colleague unaffected
  assert.equal((await N.listNotifications(admin)).length, 1);
  assert.equal((await N.listNotifications(trainerA)).length, 1);

  await N.deleteAllNotifications(trainerA);
  assert.equal((await N.listNotifications(trainerA)).length, 0);
  assert.equal((await N.listNotifications(trainerB)).length, 0);
});

// ---- events: capture the emails instead of sending them ----
const sent = [];
const realFetch = globalThis.fetch;
function captureEmails() {
  sent.length = 0;
  process.env.RESEND_API_KEY = "test-key";
  process.env.NOTIFY_FROM_EMAIL = "KP WELLORA <no-reply@test.com>";
  process.env.SALES_NOTIFY_EMAIL = "sales@team.com";
  process.env.ADMIN_NOTIFY_EMAIL = "admin@team.com";
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    sent.push({ to: body.to, subject: body.subject, text: body.text });
    return { ok: true, status: 200, text: async () => "" };
  };
}
function stopCapture() {
  globalThis.fetch = realFetch;
  delete process.env.RESEND_API_KEY;
}
const emailsTo = (addr) => sent.filter((m) => m.to.includes(addr));
const clearBells = () => { dbStore.notifications.docs.length = 0; };
const booking = (over = {}) => ({
  bookingId: "DB-1", leadId: "FP-1", kind: "demo", status: "Waiting for Trainer",
  customerName: "Asha Rao", customerEmail: "asha@x.com", trainerId: TRAINER_A, trainerName: "Trainer A",
  date: "2099-06-10", time: "17:00", ...over,
});
const titles = (user) => N.listNotifications(user).then((l) => l.map((i) => i.title));

test("paid lead: customer receipt, sales email, sales bell", async () => {
  captureEmails(); clearBells();
  await notif.notifyPaidLead({ leadId: "FP-1", name: "Asha Rao", email: "asha@x.com", phone: "9876543210", packageName: "Yoga", amount: 1000000 });
  assert.equal(emailsTo("asha@x.com").length, 1);
  assert.match(emailsTo("asha@x.com")[0].text, /₹10,000/);
  assert.equal(emailsTo("sales@team.com").length, 1);
  assert.deepEqual(await titles(sales1), ["New paid request: Asha Rao"]);
  stopCapture();
});

test("booking created: customer is told who their trainer is, trainer gets email + bell", async () => {
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking(), previousStatus: null });

  const customer = emailsTo("asha@x.com");
  assert.equal(customer.length, 1);
  assert.equal(customer[0].subject, "Your trainer has been assigned");
  assert.match(customer[0].text, /Trainer A/);
  assert.match(customer[0].text, /10 Jun 2099/);

  assert.equal(emailsTo("a@trainer.com").length, 1);
  assert.deepEqual(await titles(trainerA), ["New demo session request"]);
  stopCapture();
});

test("trainer who switched booking emails off still gets the bell", async () => {
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking({ trainerId: TRAINER_B, trainerName: "Trainer B" }), previousStatus: null });
  assert.equal(emailsTo("b@trainer.com").length, 0);
  assert.deepEqual(await titles(trainerB), ["New demo session request"]);
  stopCapture();
});

test("trainer who switched ALL emails off gets no email either", async () => {
  const TRAINER_C = "c".repeat(24);
  await db.collection("users").insertOne({ _id: TRAINER_C, name: "Trainer C", email: "c@trainer.com", role: "trainer", settings: { emailNotifications: false, bookingNotifications: true } });
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking({ trainerId: TRAINER_C, trainerName: "Trainer C" }), previousStatus: null });
  assert.equal(emailsTo("c@trainer.com").length, 0);
  assert.deepEqual(await titles({ id: TRAINER_C, role: "trainer" }), ["New demo session request"]);
  stopCapture();
});

test("confirmed: customer email + sales bell; not repeated for an unchanged status", async () => {
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking({ status: "Confirmed" }), previousStatus: "Waiting for Trainer" });
  assert.equal(emailsTo("asha@x.com")[0].subject, "Your demo session is confirmed");
  assert.deepEqual(await titles(sales1), ["Confirmed: Asha Rao"]);
  stopCapture();
});

test("declined and reschedule request alert sales by bell and email", async () => {
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking({ status: "Declined by Trainer" }), previousStatus: "Waiting for Trainer" });
  await notif.notifyBookingChange({ booking: booking({ status: "Rescheduled", proposedDate: "2099-06-12", proposedTime: "09:00" }), previousStatus: "Confirmed" });
  assert.equal(emailsTo("sales@team.com").length, 2);
  const t = await titles(sales1);
  assert.ok(t.includes("Trainer declined: Asha Rao"));
  assert.ok(t.includes("New time proposed: Asha Rao"));
  stopCapture();
});

test("cancelled: trainer and customer are told", async () => {
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking({ status: "Cancelled" }), previousStatus: "Confirmed" });
  assert.equal(emailsTo("asha@x.com")[0].subject, "Your demo session was cancelled");
  assert.equal(emailsTo("a@trainer.com").length, 1);
  assert.deepEqual(await titles(trainerA), ["demo session cancelled"]);
  stopCapture();
});

test("completed: intro asks sales for feedback, demo prompts a follow-up, no-show alerts sales", async () => {
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking({ kind: "intro", status: "Completed" }), previousStatus: "Confirmed" });
  await notif.notifyBookingChange({ booking: booking({ status: "Completed" }), previousStatus: "Confirmed" });
  await notif.notifyBookingChange({ booking: booking({ status: "No Show" }), previousStatus: "Confirmed" });
  const t = await titles(sales1);
  assert.ok(t.includes("Feedback needed: Asha Rao"));
  assert.ok(t.includes("Demo completed: Asha Rao"));
  assert.ok(t.includes("Customer no-show: Asha Rao"));
  assert.equal(emailsTo("sales@team.com").length, 1); // only the intro "feedback needed" is emailed
  stopCapture();
});

test("package sessions do not spam sales when completed", async () => {
  captureEmails(); clearBells();
  await notif.notifyBookingChange({ booking: booking({ kind: "package-session", status: "Completed" }), previousStatus: "Confirmed" });
  assert.equal((await titles(sales1)).length, 0);
  assert.equal(sent.length, 0);
  stopCapture();
});

test("package activated: customer email + trainer bell; refunds notify admin and customer", async () => {
  captureEmails(); clearBells();
  const enr = { customerName: "Asha Rao", customerEmail: "asha@x.com", packageName: "Yoga", trainerId: TRAINER_A, trainerName: "Trainer A",
    refund: { reason: "Customer rejected 3 trainers.", amount: 900000 } };

  await notif.notifyPackageActivated(enr);
  assert.match(emailsTo("asha@x.com")[0].subject, /package is active/);
  assert.deepEqual(await titles(trainerA), ["New client"]);

  await notif.notifyRefundReview(enr);
  assert.equal(emailsTo("admin@team.com").length, 1);
  assert.deepEqual(await titles(admin), ["Refund decision needed: Asha Rao"]);

  await notif.notifyRefundProcessed(enr);
  assert.match(emailsTo("asha@x.com").at(-1).text, /₹9,000/);
  assert.ok((await titles(admin)).includes("Refund sent: Asha Rao"));
  stopCapture();
});

test("email provider failure never throws and the bell still works", async () => {
  clearBells();
  process.env.RESEND_API_KEY = "k"; process.env.NOTIFY_FROM_EMAIL = "x@y.com";
  globalThis.fetch = async () => { throw new Error("network down"); };
  await notif.notifyPaidLead({ leadId: "FP-2", name: "Ravi", email: "r@x.com", phone: "9000000000", packageName: "Yoga", amount: 100 });
  assert.deepEqual(await titles(sales1), ["New paid request: Ravi"]);
  stopCapture();
});

test("without email settings nothing is sent but bells still appear", async () => {
  clearBells(); sent.length = 0;
  delete process.env.RESEND_API_KEY;
  await notif.notifyPaidLead({ leadId: "FP-3", name: "Meera", email: "m@x.com", phone: "9000000001", packageName: "Yoga", amount: 100 });
  assert.equal(sent.length, 0);
  assert.equal((await titles(sales1)).length, 1);
});
