import { parseSlotIST } from "./pipelineRules.js";

// The customer gives up to 3 preferred dates and times on the booking form. Sales may only
// book one of those, and a trainer who cannot make the booked time may only propose one of
// the customer's OTHER times. Everything here is pure, so the screens and the API routes
// use exactly the same rules.
//
// A slot looks like: { priority: 1, date: "2026-09-20", time: "17:00" }  (India time)

// Sales may add a time the customer agreed to on the phone, up to this many in total.
export const MAX_PREFERRED_SLOTS = 8;

const CHOICE = ["1st choice", "2nd choice", "3rd choice"];

export const slotKey = (date, time) => `${date}|${time}`;

// "Sat, 20 Sept 2026 · 5:00 PM" (India time, same on every device)
export function formatSlotLabel(date, time) {
  const at = parseSlotIST(date, time);

  if (!at) return `${date} ${time}`;

  const day = at.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const clock = at
    .toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    })
    .toUpperCase();

  return `${day} · ${clock}`;
}

// Valid slots only, without duplicates, in the order the customer gave them.
export function listPreferredSlots(slots) {
  const seen = new Set();
  const result = [];

  for (const slot of Array.isArray(slots) ? slots : []) {
    if (!parseSlotIST(slot?.date, slot?.time)) continue;

    const key = slotKey(slot.date, slot.time);

    if (seen.has(key)) continue;

    seen.add(key);
    result.push({
      priority: Number(slot.priority) || result.length + 1,
      date: slot.date,
      time: slot.time,
      addedBySales: Boolean(slot.addedBySales),
    });
  }

  return result;
}

// What the dropdown shows: the customer's slots that are still in the future, minus any
// in `exclude` (for a reschedule: the time that is already booked).
export function getSelectableSlots(slots, { now = new Date(), exclude = [] } = {}) {
  const excluded = new Set(exclude.map((s) => slotKey(s.date, s.time)));

  return listPreferredSlots(slots)
    .filter((s) => {
      const at = parseSlotIST(s.date, s.time);

      return at && at.getTime() > now.getTime() && !excluded.has(slotKey(s.date, s.time));
    })
    .map((s) => {
      const choice = !s.addedBySales && CHOICE[s.priority - 1] ? CHOICE[s.priority - 1] : "Added time";

      return {
        date: s.date,
        time: s.time,
        label: `${choice}: ${formatSlotLabel(s.date, s.time)}`,
      };
    });
}

// Sales creating a demo booking or an intro session.
export function checkPreferredSlotChoice(slots, date, time, { now = new Date() } = {}) {
  const at = parseSlotIST(date, time);

  if (!at) return { ok: false, message: "Please select a valid date and time." };

  if (at.getTime() <= now.getTime()) {
    return { ok: false, message: "Please select a future date and time." };
  }

  const allowed = listPreferredSlots(slots).some((s) => slotKey(s.date, s.time) === slotKey(date, time));

  if (!allowed) {
    return {
      ok: false,
      message: "Please choose one of the times the customer asked for.",
    };
  }

  return { ok: true };
}

// A trainer proposing another time for a booking.
//   demo and intro sessions : only the customer's OTHER preferred times
//   package sessions        : any future time (the customer's 3 times were for the first session)
export function checkTrainerRescheduleChoice({
  kind,
  currentDate,
  currentTime,
  slots,
  date,
  time,
  now = new Date(),
}) {
  const at = parseSlotIST(date, time);

  if (!at) return { ok: false, message: "Please select a valid proposed date and time." };

  if (at.getTime() <= now.getTime()) {
    return { ok: false, message: "Please select a future date and time." };
  }

  if (kind === "package-session") return { ok: true };

  if (slotKey(date, time) === slotKey(currentDate, currentTime)) {
    return { ok: false, message: "That is the time already booked. Choose one of the customer's other times." };
  }

  const allowed = listPreferredSlots(slots).some((s) => slotKey(s.date, s.time) === slotKey(date, time));

  if (!allowed) {
    return {
      ok: false,
      message: "Please choose one of the customer's other preferred times.",
    };
  }

  return { ok: true };
}
