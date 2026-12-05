import test from "node:test";
import assert from "node:assert/strict";
import { dbStore } from "./fakedb.mjs";
import { FEATURES } from "@/lib/features";

const { createLead, getLeadByLeadId } = await import("@/lib/models/lead");
const { checkLeadOnboardingForPackage } = await import("@/lib/pipelineRules");
const { createEnrollmentForLead } = await import("@/lib/models/enrollment");
const { assertOnboardingCompleteForPackage, syncAfterBookingChange } = await import("@/lib/models/pipelineSync");
const { getTrainerProfile, runTrainerComplianceCron, addTrainerStrike, removeTrainerStrike, sanitizeTrainerProfileForRole } = await import("@/lib/models/trainerProfile");
const { listTrainerPayouts } = await import("@/lib/models/payout");
const { checkTrainerSelectable } = await import("@/lib/trainerEligibility");

const baseLead = { name: "Test Flow 5", phone: "9111111111", email: "flow5@x.com", packageType: "main", paymentStatus: "paid" };

test("Phase 4 & 6: Onboarding gate, compliance cron, and automated payouts", async () => {
  // 1. Onboarding gate blocks when incomplete
  const lead = await createLead({ ...baseLead, phone: "9000000501", email: "f5.1@x.com", packageType: "main" });
  FEATURES.customerOnboarding = true;
  const leadFromDb = await getLeadByLeadId(lead.leadId);
  assert.throws(() => assertOnboardingCompleteForPackage(leadFromDb), { code: "ONBOARDING_REQUIRED" });

  // 2. Onboarding gate passes when complete
  const completeLead = { ...lead, onboardingStatus: "complete" };
  assert.doesNotThrow(() => assertOnboardingCompleteForPackage(completeLead));

  // 3. Trainer eligibility enforcement
  const trainerId = "trainer_f5";
  const db = await (await import("@/lib/db")).getDb();
  await db.collection("trainerProfiles").insertOne({
    userId: trainerId,
    name: "Trainer F5",
    onboardingStage: "onboarding", // Not verified yet
    isListed: true,
  });

  const profile = await getTrainerProfile(trainerId);
  FEATURES.trainerVerification = true;
  const selectable = checkTrainerSelectable(profile, { requireListed: true, enforceVerification: true });
  assert.equal(selectable.ok, false);
  assert.ok(selectable.reason.includes("Identity onboarding has not been verified"));

  // 4. Automated payout creation on session completion
  const booking = {
    bookingId: "BK-F5-1",
    trainerId,
    kind: "intro",
    status: "Completed",
    amount: 100000,
    leadId: lead.leadId,
  };
  
  // Mock trainer profile with verified status so calculatePayout returns > 0
  await db.collection("trainerProfiles").updateOne(
    { userId: trainerId },
    { $set: { onboardingStage: "verified", verification: { aadhaarVerified: true, selfieApprovedAt: new Date(), selfieExpiresAt: new Date(Date.now() + 100000), policeApprovedAt: new Date(), policeExpiresAt: new Date(Date.now() + 100000) }, consentAt: new Date(), consentVersion: "v1", phone: "999", gender: "m", dob: "1990-01-01", specialization: "yoga", category: "yoga", experience: "5", location: "city", price: 1000, bio: "bio", languages: ["en"], areasServed: ["area"], emergencyContact: { name: "n", phone: "p" }, payoutDetails: { upiId: "u" } } }
  );

  await syncAfterBookingChange({ booking, previousStatus: "Confirmed", by: "u1", byName: "Admin" });
  
  const payouts = await listTrainerPayouts(trainerId);
  assert.equal(payouts.length, 1);
  assert.equal(payouts[0].amount, 20000); // Default intro fixed payout
  assert.equal(payouts[0].status, "due");

  // 5. Redaction of sensitive fields
  const rawProfile = await getTrainerProfile(trainerId);
  const sanitized = sanitizeTrainerProfileForRole(rawProfile, "public");
  assert.equal(sanitized.dob, undefined);
  assert.equal(sanitized.aadhaarLast4, undefined);
  assert.equal(sanitized.payoutDetails, undefined);

  // 6. Compliance Cron: Police Overdue Strike
  // Set verifiedAt to 31 days ago
  const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
  await db.collection("trainerProfiles").updateOne(
    { userId: trainerId },
    { $set: { "verification.verifiedAt": thirtyOneDaysAgo, "verification.policeApprovedAt": null, "verification.policeFileId": null, isListed: true } }
  );

  const stats = await runTrainerComplianceCron({ now: new Date() });
  assert.equal(stats.policeOverdueSuspended, 1);

  const updatedProfile = await getTrainerProfile(trainerId);
  assert.equal(updatedProfile.isListed, false);
  assert.equal(updatedProfile.onboardingStage, "suspended");
  assert.ok(updatedProfile.strikes.some(s => s.type === "police_overdue" && s.active !== false));
});
