import test from "node:test";
import assert from "node:assert";
import { checkTrainerScheduleWarning } from "../trainerScheduleRules.js";

test("checkTrainerScheduleWarning matches when within schedule and warns when outside", () => {
  const schedule = {
    monday: { enabled: true, start: "08:00", end: "12:00" },
    tuesday: { enabled: false, start: "", end: "" },
  };

  // Find next Monday date or use a known Monday: 2026-06-01 is Monday
  const resValid = checkTrainerScheduleWarning(schedule, "2026-06-01", "10:00");
  assert.strictEqual(resValid.matches, true);

  const resOutside = checkTrainerScheduleWarning(schedule, "2026-06-01", "14:00");
  assert.strictEqual(resOutside.matches, false);
  assert.ok(resOutside.reason.includes("outside trainer's MONDAY hours"));

  const resDisabled = checkTrainerScheduleWarning(schedule, "2026-06-02", "10:00"); // Tuesday
  assert.strictEqual(resDisabled.matches, false);
  assert.ok(resDisabled.reason.includes("not scheduled to work on TUESDAYs"));
});
