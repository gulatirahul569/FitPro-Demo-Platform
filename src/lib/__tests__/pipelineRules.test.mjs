import test from "node:test";
import assert from "node:assert/strict";
import {
  leadStatusForBooking,
  attemptStatusForBooking,
  shouldUpdateLeadStatus,
  parseSlotIST,
} from "../pipelineRules.js";

test("demo booking status -> lead status", () => {
  const m = (s) => leadStatusForBooking("demo", s);
  assert.equal(m("Waiting for Customer"), "Demo Pending");
  assert.equal(m("Waiting for Trainer"), "Demo Pending");
  assert.equal(m("Pending Payment"), "Pending Payment");
  assert.equal(m("Confirmed"), "Demo Confirmed");
  assert.equal(m("Completed"), "Demo Completed");
  for (const s of ["Rescheduled", "Cancelled", "No Show", "Declined by Trainer"]) {
    assert.equal(m(s), "Availability Check");
  }
  assert.equal(leadStatusForBooking(undefined, "Confirmed"), "Demo Confirmed"); // old rows have no kind
});

test("intro booking status -> lead status (trial flow)", () => {
  const m = (s) => leadStatusForBooking("intro", s);
  for (const s of ["Waiting for Customer", "Waiting for Trainer", "Pending Payment", "Confirmed"]) {
    assert.equal(m(s), "Intro Scheduled");
  }
  assert.equal(m("Completed"), "Awaiting Feedback");
  assert.equal(m("Declined by Trainer"), "Availability Check");
});

test("package sessions and unknown input never move the lead", () => {
  assert.equal(leadStatusForBooking("package-session", "Completed"), null);
  assert.equal(leadStatusForBooking("demo", "Something Else"), null);
  assert.equal(leadStatusForBooking("weird", "Confirmed"), null);
});

test("ended bookings map to attempt statuses", () => {
  assert.equal(attemptStatusForBooking("Declined by Trainer"), "Trainer Declined");
  assert.equal(attemptStatusForBooking("No Show"), "No Show");
  assert.equal(attemptStatusForBooking("Cancelled"), "Cancelled");
  assert.equal(attemptStatusForBooking("Completed"), null);
});

test("a booking change never overwrites a lead that has moved past the booking stage", () => {
  for (const s of ["Package Active", "Refund Review", "Refunded", "Converted / Closed"]) {
    assert.equal(shouldUpdateLeadStatus(s, "Demo Pending"), false);
  }
  assert.equal(shouldUpdateLeadStatus("Contacting", "Demo Pending"), true);
  assert.equal(shouldUpdateLeadStatus("Demo Pending", "Demo Pending"), false);
  assert.equal(shouldUpdateLeadStatus("Contacting", null), false);
});

test("parseSlotIST validates real dates and times", () => {
  assert.ok(parseSlotIST("2099-01-31", "17:30") instanceof Date);
  assert.equal(parseSlotIST("2099-02-30", "10:00"), null); // no such day
  assert.equal(parseSlotIST("2099-01-31", "25:00"), null);
  assert.equal(parseSlotIST("2099-1-31", "10:00"), null);
  assert.equal(parseSlotIST(undefined, "10:00"), null);
  // 17:30 IST is 12:00 UTC
  assert.equal(parseSlotIST("2099-01-31", "17:30").toISOString(), "2099-01-31T12:00:00.000Z");
});

/* ---------------------- sales booking status moves ---------------------- */
import { checkSalesBookingMove } from "../pipelineRules.js";

const past = new Date("2000-01-01T10:00:00+05:30");
const future = new Date("2099-01-01T10:00:00+05:30");

test("sales: Completed / No Show only from Confirmed and only after the session started", () => {
  assert.equal(checkSalesBookingMove("Confirmed", "Completed", { slot: past }).ok, true);
  assert.equal(checkSalesBookingMove("Confirmed", "No Show", { slot: past }).ok, true);
  assert.equal(checkSalesBookingMove("Confirmed", "Completed", { slot: future }).ok, false); // not started
  assert.equal(checkSalesBookingMove("Waiting for Trainer", "Completed", { slot: past }).ok, false);
});

test("sales: final statuses are locked, admin can correct them", () => {
  for (const s of ["Completed", "Cancelled", "No Show", "Declined by Trainer"]) {
    assert.equal(checkSalesBookingMove(s, "Cancelled").ok, false);
  }
  assert.equal(checkSalesBookingMove("Completed", "Cancelled", { isAdmin: true }).ok, true);
});

test("sales: cancel anything live, shuffle waiting states, never Confirmed/Rescheduled", () => {
  for (const s of ["Waiting for Customer", "Waiting for Trainer", "Pending Payment", "Confirmed", "Rescheduled"]) {
    assert.equal(checkSalesBookingMove(s, "Cancelled").ok, true);
  }
  assert.equal(checkSalesBookingMove("Waiting for Customer", "Waiting for Trainer").ok, true);
  assert.equal(checkSalesBookingMove("Confirmed", "Waiting for Customer").ok, false);
  assert.equal(checkSalesBookingMove("Waiting for Trainer", "Confirmed").ok, false);
  assert.equal(checkSalesBookingMove("Waiting for Trainer", "Rescheduled").ok, false);
  assert.equal(checkSalesBookingMove("Confirmed", "Confirmed").ok, false);
  assert.equal(checkSalesBookingMove("Waiting for Trainer", "Declined by Trainer").ok, true);
  assert.equal(checkSalesBookingMove("Confirmed", "Declined by Trainer").ok, false);
});
