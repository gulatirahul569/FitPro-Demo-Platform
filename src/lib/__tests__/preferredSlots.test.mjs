import test from "node:test";
import assert from "node:assert/strict";
import {
  getSelectableSlots,
  listPreferredSlots,
  checkPreferredSlotChoice,
  checkTrainerRescheduleChoice,
  formatSlotLabel,
} from "../preferredSlots.js";

const NOW = new Date("2099-06-01T00:00:00+05:30");

// the customer's three choices from the booking form
const slots = [
  { priority: 1, date: "2099-06-10", time: "17:00" },
  { priority: 2, date: "2099-06-11", time: "09:00" },
  { priority: 3, date: "2099-06-12", time: "18:30" },
];

test("dropdown shows the customer's times, in the order they were given", () => {
  const options = getSelectableSlots(slots, { now: NOW });
  assert.equal(options.length, 3);
  assert.deepEqual(options.map((o) => `${o.date} ${o.time}`), ["2099-06-10 17:00", "2099-06-11 09:00", "2099-06-12 18:30"]);
  assert.match(options[0].label, /^1st choice: /);
  assert.match(options[1].label, /^2nd choice: /);
  assert.match(options[2].label, /^3rd choice: /);
});

test("times that already passed are not offered", () => {
  const options = getSelectableSlots(slots, { now: new Date("2099-06-10T18:00:00+05:30") });
  assert.deepEqual(options.map((o) => o.date), ["2099-06-11", "2099-06-12"]);
});

test("rescheduling: the booked time is removed, so only the other two remain", () => {
  const options = getSelectableSlots(slots, { now: NOW, exclude: [{ date: "2099-06-10", time: "17:00" }] });
  assert.equal(options.length, 2);
  assert.deepEqual(options.map((o) => o.date), ["2099-06-11", "2099-06-12"]);
});

test("a time the trainer is already busy with is hidden too", () => {
  const options = getSelectableSlots(slots, {
    now: NOW,
    exclude: [{ date: "2099-06-10", time: "17:00" }, { date: "2099-06-11", time: "09:00" }],
  });
  assert.deepEqual(options.map((o) => o.date), ["2099-06-12"]);
});

test("broken or duplicate slots are ignored; sales-added times are labelled", () => {
  const messy = [
    ...slots,
    { priority: 1, date: "2099-06-10", time: "17:00" }, // duplicate
    { priority: 2, date: "2099-02-30", time: "10:00" }, // no such day
    { date: "bad", time: "bad" },
    null,
    { priority: 4, date: "2099-06-15", time: "08:00", addedBySales: true },
  ];
  assert.equal(listPreferredSlots(messy).length, 4);
  const added = getSelectableSlots(messy, { now: NOW }).at(-1);
  assert.match(added.label, /^Added time: /);
  assert.deepEqual(getSelectableSlots(undefined, { now: NOW }), []);
});

test("label is readable and always in India time", () => {
  const label = formatSlotLabel("2099-06-10", "17:00");
  assert.match(label, /5:00 PM/);
  assert.match(label, /2099/);
});

test("sales can only book one of the customer's times", () => {
  assert.equal(checkPreferredSlotChoice(slots, "2099-06-11", "09:00", { now: NOW }).ok, true);

  const other = checkPreferredSlotChoice(slots, "2099-06-11", "10:00", { now: NOW });
  assert.equal(other.ok, false);
  assert.match(other.message, /times the customer asked for/);

  assert.equal(checkPreferredSlotChoice(slots, "2099-06-10", "17:00", { now: new Date("2099-06-11T00:00:00+05:30") }).ok, false); // passed
  assert.equal(checkPreferredSlotChoice(slots, "nope", "09:00", { now: NOW }).ok, false);
  assert.equal(checkPreferredSlotChoice([], "2099-06-11", "09:00", { now: NOW }).ok, false); // lead has no times
});

const base = { kind: "demo", currentDate: "2099-06-10", currentTime: "17:00", slots, now: NOW };

test("trainer reschedule: only the customer's OTHER times", () => {
  assert.equal(checkTrainerRescheduleChoice({ ...base, date: "2099-06-11", time: "09:00" }).ok, true);
  assert.equal(checkTrainerRescheduleChoice({ ...base, date: "2099-06-12", time: "18:30" }).ok, true);

  const same = checkTrainerRescheduleChoice({ ...base, date: "2099-06-10", time: "17:00" });
  assert.equal(same.ok, false);
  assert.match(same.message, /already booked/);

  const free = checkTrainerRescheduleChoice({ ...base, date: "2099-06-20", time: "10:00" });
  assert.equal(free.ok, false);
  assert.match(free.message, /other preferred times/);

  assert.equal(checkTrainerRescheduleChoice({ ...base, date: "2099-06-11", time: "09:00", now: new Date("2099-06-12T00:00:00+05:30") }).ok, false);
  assert.equal(checkTrainerRescheduleChoice({ ...base, date: "bad", time: "09:00" }).ok, false);
});

test("trainer reschedule applies to intro sessions too, but package sessions stay free", () => {
  assert.equal(checkTrainerRescheduleChoice({ ...base, kind: "intro", date: "2099-06-20", time: "10:00" }).ok, false);
  assert.equal(checkTrainerRescheduleChoice({ ...base, kind: undefined, date: "2099-06-20", time: "10:00" }).ok, false); // old rows
  assert.equal(checkTrainerRescheduleChoice({ ...base, kind: "package-session", date: "2099-06-20", time: "10:00" }).ok, true);
  assert.equal(checkTrainerRescheduleChoice({ ...base, kind: "package-session", date: "2000-01-01", time: "10:00" }).ok, false); // still not in the past
});
