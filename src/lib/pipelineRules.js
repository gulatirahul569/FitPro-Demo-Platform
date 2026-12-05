// Pure rules that connect a BOOKING's status to the LEAD's pipeline status.
// No imports and no database, so it can be tested directly and is used the same way
// by the sales, trainer and admin routes. That is what keeps the pipeline consistent.

// A booking that ended without the session happening.
export const BOOKING_END_STATUSES = ["Cancelled", "No Show", "Declined by Trainer"];

// The lead statuses a booking change must never overwrite: the lead has already
// moved past the booking stage (package running, refund, or closed).
export const PROTECTED_LEAD_STATUSES = [
  "Converted / Closed",
  "Package Active",
  "Refund Review",
  "Refunded",
];

// Which pipeline status matches a booking in this status?
//   kind "demo"  : the single demo session
//   kind "intro" : a trial session with one trainer (main package)
//   kind "package-session": regular session, does not move the lead
export function leadStatusForBooking(kind, bookingStatus) {
  const k = kind || "demo";

  if (k === "package-session") return null;

  if (k !== "demo" && k !== "intro") return null;

  switch (bookingStatus) {
    case "Waiting for Customer":
    case "Waiting for Trainer":
      return k === "intro" ? "Intro Scheduled" : "Demo Pending";

    case "Pending Payment":
      return k === "intro" ? "Intro Scheduled" : "Pending Payment";

    case "Confirmed":
      return k === "intro" ? "Intro Scheduled" : "Demo Confirmed";

    case "Completed":
      return k === "intro" ? "Awaiting Feedback" : "Demo Completed";

    // The slot needs sorting out again (new time, or another trainer).
    case "Rescheduled":
    case "Cancelled":
    case "No Show":
    case "Declined by Trainer":
      return "Availability Check";

    default:
      return null;
  }
}

// How an ended booking is recorded on the trainer attempt (intro bookings only).
export function attemptStatusForBooking(bookingStatus) {
  switch (bookingStatus) {
    case "Cancelled":
      return "Cancelled";
    case "No Show":
      return "No Show";
    case "Declined by Trainer":
      return "Trainer Declined";
    default:
      return null;
  }
}

// Should the lead really be changed?
export function shouldUpdateLeadStatus(currentStatus, nextStatus) {
  if (!nextStatus) return false;
  if (currentStatus === nextStatus) return false;
  return !PROTECTED_LEAD_STATUSES.includes(currentStatus);
}

// "2026-09-20" + "17:00" (Asia/Kolkata) -> Date, or null when invalid.
export function parseSlotIST(date, time) {
  if (
    typeof date !== "string" ||
    typeof time !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  ) {
    return null;
  }

  const calendarDate = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !== date
  ) {
    return null;
  }

  const slot = new Date(`${date}T${time}:00+05:30`);

  return Number.isNaN(slot.getTime()) ? null : slot;
}

// Statuses that cannot be changed again by sales (only an admin can correct them).
export const FINAL_BOOKING_STATUSES = [
  "Completed",
  "Cancelled",
  "No Show",
  "Declined by Trainer",
];

const WAITING_BOOKING_STATUSES = [
  "Waiting for Customer",
  "Waiting for Trainer",
  "Pending Payment",
];

// May SALES move a booking from one status to another? (Confirmed and Rescheduled have
// their own approval flows and are never set through this.)
// Returns { ok: true } or { ok: false, message }.
export function checkSalesBookingMove(
  from,
  to,
  { slot = null, now = new Date(), isAdmin = false } = {}
) {
  if (from === to) return { ok: false, message: `The booking is already ${to}.` };

  if (FINAL_BOOKING_STATUSES.includes(from) && !isAdmin) {
    return {
      ok: false,
      message: `A ${from} booking cannot be changed. Create a new booking instead.`,
    };
  }

  if (to === "Confirmed" || to === "Rescheduled") {
    return {
      ok: false,
      message: "Use the confirmation or reschedule workflow for this.",
    };
  }

  if (to === "Completed" || to === "No Show") {
    if (from !== "Confirmed" && !isAdmin) {
      return {
        ok: false,
        message: `Only a Confirmed session can be marked ${to}.`,
      };
    }

    if (slot && slot.getTime() > now.getTime()) {
      return {
        ok: false,
        message: `This session has not started yet, so it cannot be marked ${to}.`,
      };
    }

    return { ok: true };
  }

  if (to === "Cancelled") return { ok: true };

  // Moving between the "waiting" statuses (who we are waiting for).
  if (WAITING_BOOKING_STATUSES.includes(to)) {
    if (WAITING_BOOKING_STATUSES.includes(from) || isAdmin) return { ok: true };

    return { ok: false, message: `A ${from} booking cannot go back to ${to}.` };
  }

  if (to === "Declined by Trainer") {
    return WAITING_BOOKING_STATUSES.includes(from) || isAdmin
      ? { ok: true }
      : { ok: false, message: "Only a pending booking can be declined." };
  }

  return { ok: false, message: "Invalid status." };
}

// Onboarding gate before starting a main-package trial or direct package.
export function checkLeadOnboardingForPackage(lead, { customerOnboardingEnabled = false } = {}) {
  if (!customerOnboardingEnabled) return { ok: true };
  if (!lead || lead.packageType !== "main") return { ok: true };
  if (lead.matchStatus === "possible") {
    return {
      ok: false,
      code: "POSSIBLE_MATCH_PENDING",
      message: "Possible customer match is awaiting admin review before starting the package.",
    };
  }
  if (lead.onboardingStatus !== "complete") {
    return {
      ok: false,
      code: "ONBOARDING_REQUIRED",
      message: "Customer onboarding must be completed before starting a trial or package.",
    };
  }
  return { ok: true };
}
