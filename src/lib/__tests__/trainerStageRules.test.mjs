import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionStage,
  applyStageTransition,
  checkCanReapply,
  StageRuleError,
} from "../trainerStageRules.js";

test("stage transitions enforce valid workflow moves", () => {
  assert.equal(canTransitionStage("applied", "shortlisted"), true);
  assert.equal(canTransitionStage("applied", "listed"), false);
  assert.equal(canTransitionStage("shortlisted", "interview_scheduled"), true);
  assert.equal(canTransitionStage("interview_scheduled", "interview_passed"), true);
  assert.equal(canTransitionStage("interview_passed", "invited"), true);
  assert.equal(canTransitionStage("invited", "onboarding"), true);
  assert.equal(canTransitionStage("onboarding", "onboarding_submitted"), true);
  assert.equal(canTransitionStage("onboarding_submitted", "verified"), true);
  assert.equal(canTransitionStage("verified", "listing_requested"), true);
  assert.equal(canTransitionStage("listing_requested", "listed"), true);
  assert.equal(canTransitionStage("rejected", "shortlisted"), false);
});

test("applyStageTransition requires reason on reject and records history", () => {
  const app = { stage: "shortlisted", history: [] };
  assert.throws(
    () => applyStageTransition(app, "rejected", { by: "admin1" }),
    (err) => err instanceof StageRuleError && err.code === "REASON_REQUIRED"
  );

  const next = applyStageTransition(app, "interview_scheduled", {
    by: "admin1",
    byName: "Admin",
    now: new Date("2026-12-03T10:00:00Z"),
  });
  assert.equal(next.stage, "interview_scheduled");
  assert.equal(next.history.length, 1);
  assert.equal(app.stage, "shortlisted"); // immutable
});

test("checkCanReapply blocks open applications and enforces 30-day rejection cooldown", () => {
  const now = new Date("2026-12-03T10:00:00Z");
  assert.equal(checkCanReapply([{ stage: "shortlisted" }], now).code, "APPLICATION_EXISTS");

  const tenDaysAgo = new Date("2026-11-23T10:00:00Z");
  const blocked = checkCanReapply([{ stage: "rejected", rejectedAt: tenDaysAgo }], now);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "REAPPLY_COOLDOWN");
  assert.equal(blocked.retryAfterDays, 20);

  const thirtyOneDaysAgo = new Date("2026-11-02T09:00:00Z");
  const allowed = checkCanReapply([{ stage: "rejected", rejectedAt: thirtyOneDaysAgo }], now);
  assert.equal(allowed.ok, true);
});
