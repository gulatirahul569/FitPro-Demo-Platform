import { parseSlotIST } from "./pipelineRules.js";

/**
 * Pure helper to check if a booking date/time falls within the trainer's weekly schedule.
 * Returns { matches: true } or { matches: false, reason }
 */
export function checkTrainerScheduleWarning(schedule, date, time) {
  if (!schedule || !date || !time) return { matches: true };

  const parsed = parseSlotIST(date, time);
  if (!parsed || Number.isNaN(parsed.getTime())) {
    return { matches: true };
  }

  // Convert Date object to IST day name and HH:mm minutes
  const options = { timeZone: "Asia/Kolkata", weekday: "long" };
  const formatter = new Intl.DateTimeFormat("en-US", options);
  const dayName = formatter.format(parsed).toLowerCase();

  // Get IST hour and minute
  const istDate = new Date(parsed.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const slotMinutes = istDate.getHours() * 60 + istDate.getMinutes();

  const dayRule = schedule[dayName];

  if (!dayRule || !dayRule.enabled) {
    return {
      matches: false,
      reason: `Trainer is not scheduled to work on ${dayName.toUpperCase()}s.`,
    };
  }

  const parseTimeStr = (tStr) => {
    const m = String(tStr || "").match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };

  const startMin = parseTimeStr(dayRule.start);
  const endMin = parseTimeStr(dayRule.end);

  if (startMin !== null && endMin !== null) {
    if (slotMinutes < startMin || slotMinutes > endMin) {
      return {
        matches: false,
        reason: `Slot ${time} is outside trainer's ${dayName.toUpperCase()} hours (${dayRule.start}–${dayRule.end}).`,
      };
    }
  }

  return { matches: true };
}
