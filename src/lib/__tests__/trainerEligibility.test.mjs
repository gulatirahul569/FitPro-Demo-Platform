import test from "node:test";
import assert from "node:assert/strict";
import { getTrainerEligibility, checkTrainerSelectable } from "../trainerEligibility.js";

function validProfile(overrides = {}) {
  const now = new Date("2026-12-03T10:00:00Z");
  const future = new Date("2027-05-01T10:00:00Z");
  return {
    userId: "t1",
    name: "Ravi Kumar",
    phone: "9876543210",
    gender: "male",
    dob: "1992-05-10",
    specialization: "Strength",
    category: "muscle-building",
    experience: "5 years",
    certification: "ACE",
    location: "Delhi",
    price: 4000,
    bio: "Certified coach",
    languages: ["English", "Hindi"],
    areasServed: ["South Delhi"],
    emergencyContact: { name: "Amit", phone: "9876543211" },
    payoutDetails: { method: "upi", upiId: "ravi@upi" },
    consentAt: now,
    consentVersion: "trainer-v1",
    onboardingStage: "verified",
    isListed: true,
    suspendedAt: null,
    verification: {
      aadhaarVerified: true,
      selfieFileId: "FILE-1",
      selfieApprovedAt: now,
      selfieExpiresAt: future,
      policeFileId: "FILE-2",
      policeApprovedAt: now,
      policeExpiresAt: future,
    },
    ...overrides,
  };
}

test("getTrainerEligibility passes only when every compliance requirement is met", () => {
  const now = new Date("2026-12-03T10:00:00Z");
  const res = getTrainerEligibility(validProfile(), now);
  assert.equal(res.eligible, true);
  assert.deepEqual(res.codes, []);
});

test("getTrainerEligibility catches every missing or expired requirement", () => {
  const now = new Date("2026-12-03T10:00:00Z");
  const past = new Date("2026-12-03T09:59:59Z");

  assert.equal(getTrainerEligibility(null, now).codes.includes("PROFILE_MISSING"), true);
  assert.equal(getTrainerEligibility(validProfile({ suspendedAt: now }), now).codes.includes("SUSPENDED"), true);
  assert.equal(getTrainerEligibility(validProfile({ onboardingStage: "onboarding" }), now).codes.includes("STAGE_NOT_VERIFIED"), true);
  assert.equal(getTrainerEligibility(validProfile({ gender: "" }), now).codes.includes("PROFILE_INCOMPLETE"), true);
  assert.equal(getTrainerEligibility(validProfile({ payoutDetails: {} }), now).codes.includes("PROFILE_INCOMPLETE"), true);
  assert.equal(getTrainerEligibility(validProfile({ consentAt: null }), now).codes.includes("CONSENT_MISSING"), true);

  const noAadhaar = validProfile();
  noAadhaar.verification.aadhaarVerified = false;
  assert.equal(getTrainerEligibility(noAadhaar, now).codes.includes("AADHAAR_NOT_VERIFIED"), true);

  const expiredSelfie = validProfile();
  expiredSelfie.verification.selfieExpiresAt = past;
  assert.equal(getTrainerEligibility(expiredSelfie, now).codes.includes("SELFIE_EXPIRED"), true);

  const exactEdgeSelfie = validProfile();
  exactEdgeSelfie.verification.selfieExpiresAt = now;
  assert.equal(getTrainerEligibility(exactEdgeSelfie, now).codes.includes("SELFIE_EXPIRED"), true);

  const expiredPolice = validProfile();
  expiredPolice.verification.policeExpiresAt = past;
  assert.equal(getTrainerEligibility(expiredPolice, now).codes.includes("POLICE_EXPIRED"), true);

  const noPolice = validProfile();
  noPolice.verification.policeApprovedAt = null;
  assert.equal(getTrainerEligibility(noPolice, now).codes.includes("POLICE_NOT_APPROVED"), true);
});

test("checkTrainerSelectable respects enforceVerification flag and always blocks suspended trainers", () => {
  const now = new Date("2026-12-03T10:00:00Z");
  const legacyListed = { userId: "old", isListed: true };

  assert.equal(checkTrainerSelectable(legacyListed, { enforceVerification: false, now }).ok, true);
  assert.equal(checkTrainerSelectable(legacyListed, { enforceVerification: true, now }).ok, false);

  const suspended = validProfile({ isListed: true, suspendedAt: now });
  assert.equal(checkTrainerSelectable(suspended, { enforceVerification: false, now }).ok, false);
});
