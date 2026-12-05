import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStrike,
  applyStrikeToProfile,
  removeStrikeFromProfile,
  evaluateTrainerCompliance,
  addDays,
  addMonths,
} from "../trainerStrikeRules.js";

test("details_mismatch strike flags mismatch without auto-delisting", () => {
  const profile = {
    userId: "t1",
    isListed: true,
    onboardingStage: "onboarding_submitted",
    strikes: [],
  };
  const strike = buildStrike({
    type: "details_mismatch",
    reason: "DOB does not match Aadhaar",
    actor: { id: "a1", name: "Admin" },
  });
  const { profile: updated, autoDelisted } = applyStrikeToProfile(profile, strike);
  assert.equal(autoDelisted, false);
  assert.equal(updated.isListed, true);
  assert.equal(updated.onboardingStage, "onboarding");
  assert.equal(updated.verification.detailsMismatchFlagged, true);
  assert.equal(updated.strikes.length, 1);
});

test("police_overdue strike automatically delists and suspends trainer", () => {
  const profile = {
    userId: "t1",
    isListed: true,
    onboardingStage: "verified",
    listingStatus: "pending",
    strikes: [],
  };
  const strike = buildStrike({ type: "police_overdue", reason: "Police verification not uploaded within 30 days" });
  const { profile: updated, autoDelisted } = applyStrikeToProfile(profile, strike);
  assert.equal(autoDelisted, true);
  assert.equal(updated.isListed, false);
  assert.equal(updated.onboardingStage, "suspended");
  assert.ok(updated.suspendedAt);
  assert.equal(updated.listingStatus, "rejected");
});

test("removeStrikeFromProfile requires written note and preserves history", () => {
  const strike = buildStrike({ strikeId: "STR-1", type: "details_mismatch", reason: "Typo" });
  const profile = { strikes: [strike] };
  assert.throws(() => removeStrikeFromProfile(profile, "STR-1", { note: "" }), /written note/);
  const updated = removeStrikeFromProfile(profile, "STR-1", {
    note: "Verified manually with passport",
    actor: { id: "a1", name: "Admin" },
  });
  assert.equal(updated.strikes[0].active, false);
  assert.equal(updated.strikes[0].removalNote, "Verified manually with passport");
});

test("evaluateTrainerCompliance emits police countdown milestones idempotently and triggers overdue at day 30", () => {
  const verifiedAt = new Date("2026-01-01T00:00:00Z");
  const policeDueAt = addDays(verifiedAt, 30);
  const profile = {
    onboardingStage: "verified",
    isListed: true,
    verification: { verifiedAt, policeDueAt, policeApprovedAt: null },
    remindersSent: [],
    strikes: [],
  };

  // Day 0
  const d0 = evaluateTrainerCompliance(profile, new Date("2026-01-01T12:00:00Z"));
  assert.deepEqual(d0.newReminders, ["police_day_0"]);
  assert.equal(d0.shouldStrikePoliceOverdue, false);

  // Day 7 with day 0 already sent
  profile.remindersSent.push(...d0.newReminders);
  const d7 = evaluateTrainerCompliance(profile, new Date("2026-01-08T12:00:00Z"));
  assert.deepEqual(d7.newReminders, ["police_day_7"]);
  assert.equal(d7.alerts[0].daysLeft, 23);

  // Re-running day 7 emits nothing
  profile.remindersSent.push(...d7.newReminders);
  const d7Again = evaluateTrainerCompliance(profile, new Date("2026-01-08T18:00:00Z"));
  assert.deepEqual(d7Again.newReminders, []);

  // Day 30 triggers overdue strike once
  const d30 = evaluateTrainerCompliance(profile, new Date("2026-01-31T00:01:00Z"));
  assert.equal(d30.shouldStrikePoliceOverdue, true);
  assert.ok(d30.newReminders.includes("police_overdue_30"));
});

test("evaluateTrainerCompliance handles 6-month expiry reminders and delisting without striking by default", () => {
  const approvedAt = new Date("2026-01-31T00:00:00Z");
  const expiresAt = addMonths(approvedAt, 6); // 2026-07-31
  const profile = {
    onboardingStage: "listed",
    isListed: true,
    verification: {
      verifiedAt: approvedAt,
      policeDueAt: addDays(approvedAt, 30),
      selfieApprovedAt: approvedAt,
      selfieExpiresAt: expiresAt,
      policeApprovedAt: approvedAt,
      policeExpiresAt: expiresAt,
    },
    remindersSent: [],
    strikes: [],
  };

  // 7 days before expiry
  const rem7 = evaluateTrainerCompliance(profile, new Date("2026-07-24T12:00:00Z"));
  assert.ok(rem7.alerts.some((a) => a.kind === "expiry_reminder" && a.docType === "selfie"));
  assert.ok(rem7.alerts.some((a) => a.kind === "expiry_reminder" && a.docType === "police"));
  assert.equal(rem7.shouldDelistExpired, false);

  // On expiry
  const expired = evaluateTrainerCompliance(profile, new Date("2026-07-31T01:00:00Z"));
  assert.equal(expired.shouldDelistExpired, true);
  assert.equal(expired.shouldStrikeExpiry, false);

  const expiredWithStrike = evaluateTrainerCompliance(profile, new Date("2026-07-31T01:00:00Z"), {
    expiryIsStrike: true,
  });
  assert.equal(expiredWithStrike.shouldStrikeExpiry, true);
});
