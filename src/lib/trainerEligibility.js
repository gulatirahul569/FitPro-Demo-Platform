// Pure eligibility function used across trainer listing, admin review,
// sales assignment, and public trainer directory queries.

import { VERIFIED_AND_LATER_STAGES } from "./trainerStageRules.js";

export function isTrainerProfileComplete(profile) {
  if (!profile) return false;

  const str = (v) => typeof v === "string" && v.trim().length > 0;
  const hasList = (v) =>
    Array.isArray(v)
      ? v.some((item) => str(item))
      : typeof v === "string" && v.split(",").some((item) => item.trim().length > 0);

  if (!str(profile.phone)) return false;
  if (!str(profile.gender)) return false;
  if (!str(profile.dob)) return false;
  if (!str(profile.specialization)) return false;
  if (!str(profile.category)) return false;
  if (!str(String(profile.experience ?? ""))) return false;
  if (!str(profile.location)) return false;
  if (!(Number(profile.price) > 0)) return false;
  if (!str(profile.bio)) return false;
  if (!hasList(profile.languages)) return false;
  if (!hasList(profile.areasServed)) return false;

  const hasCertText = str(profile.certification);
  const hasCertFiles = Array.isArray(profile.verification?.certificateFileIds) && profile.verification.certificateFileIds.length > 0;
  if (!hasCertText && !hasCertFiles) return false;

  const ec = profile.emergencyContact || {};
  if (!str(ec.name) || !str(ec.phone)) return false;

  const payout = profile.payoutDetails || {};
  const hasUpi = str(payout.upiId);
  const hasBank = str(payout.accountNumber) && str(payout.ifsc);
  if (!hasUpi && !hasBank) return false;

  return true;
}

/**
 * Single source of truth for whether a trainer is eligible to be listed and assigned.
 * Enforces expiry and suspension at read time even if a scheduled job has not run yet.
 */
export function getTrainerEligibility(profile, now = new Date()) {
  if (!profile) {
    return { eligible: false, reasons: ["Trainer profile not found."], codes: ["PROFILE_MISSING"] };
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const reasons = [];
  const codes = [];

  const stage = profile.onboardingStage || "";
  if (profile.suspendedAt || stage === "suspended") {
    reasons.push("Trainer account is suspended.");
    codes.push("SUSPENDED");
  }

  if (!VERIFIED_AND_LATER_STAGES.includes(stage)) {
    reasons.push("Identity onboarding has not been verified by admin.");
    codes.push("STAGE_NOT_VERIFIED");
  }

  if (!isTrainerProfileComplete(profile)) {
    reasons.push("Trainer profile details are incomplete.");
    codes.push("PROFILE_INCOMPLETE");
  }

  if (!profile.consentAt || !profile.consentVersion) {
    reasons.push("Verification consent has not been signed.");
    codes.push("CONSENT_MISSING");
  }

  const v = profile.verification || {};

  if (!v.aadhaarVerified) {
    reasons.push("Aadhaar offline verification is required.");
    codes.push("AADHAAR_NOT_VERIFIED");
  }

  if (!v.selfieFileId || !v.selfieApprovedAt) {
    reasons.push("Selfie verification has not been approved.");
    codes.push("SELFIE_NOT_APPROVED");
  } else if (!v.selfieExpiresAt || new Date(v.selfieExpiresAt).getTime() <= nowMs) {
    reasons.push("Selfie verification has expired and must be renewed.");
    codes.push("SELFIE_EXPIRED");
  }

  if (!v.policeFileId || !v.policeApprovedAt) {
    reasons.push("Police verification has not been approved.");
    codes.push("POLICE_NOT_APPROVED");
  } else if (!v.policeExpiresAt || new Date(v.policeExpiresAt).getTime() <= nowMs) {
    reasons.push("Police verification has expired and must be renewed.");
    codes.push("POLICE_EXPIRED");
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    codes,
    stage: stage || null,
  };
}

/**
 * Checks whether a trainer can be assigned or shown publicly.
 * When `enforceVerification` is true (FEATURES.trainerVerification), full compliance
 * eligibility is enforced at read time in addition to `isListed`.
 */
export function checkTrainerSelectable(
  profile,
  { requireListed = true, enforceVerification = false, now = new Date() } = {}
) {
  if (!profile) {
    return { ok: false, reason: "This trainer is not available." };
  }

  if (profile.suspendedAt || profile.onboardingStage === "suspended") {
    return { ok: false, reason: "This trainer is currently suspended." };
  }

  if (requireListed && !profile.isListed) {
    return { ok: false, reason: "This trainer is not available." };
  }

  if (enforceVerification) {
    const elig = getTrainerEligibility(profile, now);
    if (!elig.eligible) {
      return {
        ok: false,
        reason: elig.reasons[0] || "This trainer is not eligible.",
        eligibility: elig,
      };
    }
  }

  return { ok: true };
}
