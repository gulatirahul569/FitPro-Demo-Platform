// Pure rules for trainer recruitment and onboarding lifecycle stages.

export const TRAINER_STAGES = [
  "applied",
  "shortlisted",
  "interview_scheduled",
  "interview_passed",
  "rejected",
  "invited",
  "onboarding",
  "onboarding_submitted",
  "verified",
  "listing_requested",
  "listed",
  "suspended",
];

export const STAGE_LABELS = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  interview_scheduled: "Interview Scheduled",
  interview_passed: "Interview Passed",
  rejected: "Rejected",
  invited: "Invited",
  onboarding: "Onboarding",
  onboarding_submitted: "Docs Submitted",
  verified: "Verified",
  listing_requested: "Listing Requested",
  listed: "Listed",
  suspended: "Suspended",
};

export const ALLOWED_STAGE_TRANSITIONS = {
  applied: ["shortlisted", "rejected"],
  shortlisted: ["interview_scheduled", "rejected"],
  interview_scheduled: ["interview_scheduled", "interview_passed", "rejected"],
  interview_passed: ["invited", "rejected"],
  rejected: [],
  invited: ["onboarding", "suspended"],
  onboarding: ["onboarding_submitted", "suspended"],
  onboarding_submitted: ["verified", "onboarding", "suspended"],
  verified: ["listing_requested", "listed", "onboarding", "suspended"],
  listing_requested: ["listed", "verified", "onboarding", "suspended"],
  listed: ["verified", "onboarding", "suspended"],
  suspended: ["verified", "onboarding"],
};

export const REJECT_COOLDOWN_DAYS = 30;
export const VERIFIED_AND_LATER_STAGES = ["verified", "listing_requested", "listed"];

export class StageRuleError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "StageRuleError";
    this.code = code;
  }
}

export function canTransitionStage(fromStage, toStage) {
  if (!TRAINER_STAGES.includes(toStage)) return false;
  const from = fromStage || "applied";
  const allowed = ALLOWED_STAGE_TRANSITIONS[from] || [];
  return allowed.includes(toStage);
}

export function applyStageTransition(
  record,
  toStage,
  { by = "system", byName = "System", reason = "", note = "", now = new Date() } = {}
) {
  const fromStage = record?.stage || record?.onboardingStage || "applied";

  if (!canTransitionStage(fromStage, toStage)) {
    throw new StageRuleError(
      "INVALID_STAGE_TRANSITION",
      `Cannot move trainer from "${fromStage}" to "${toStage}".`
    );
  }

  if (toStage === "rejected" && !String(reason || "").trim()) {
    throw new StageRuleError("REASON_REQUIRED", "Please provide a rejection reason.");
  }

  const entry = {
    from: fromStage,
    to: toStage,
    at: now,
    by,
    byName,
    ...(reason ? { reason: String(reason).trim().slice(0, 500) } : {}),
    ...(note ? { note: String(note).trim().slice(0, 500) } : {}),
  };

  return {
    ...record,
    stage: toStage,
    onboardingStage: toStage,
    updatedAt: now,
    history: [...(record?.history || []), entry],
  };
}

/**
 * Checks whether an applicant email can submit a new application.
 * Open applications are blocked; rejected applications may reapply after 30 days.
 */
export function checkCanReapply(existingApps = [], now = new Date()) {
  const list = Array.isArray(existingApps) ? existingApps : existingApps ? [existingApps] : [];
  if (list.length === 0) return { ok: true };

  // Any open (non-rejected) application blocks a new one
  const open = list.find((a) => {
    const stage = a.stage || (a.status === "rejected" ? "rejected" : a.status === "approved" ? "listed" : "applied");
    return stage !== "rejected";
  });

  if (open) {
    return {
      ok: false,
      code: "APPLICATION_EXISTS",
      message: "An active application with this email already exists.",
    };
  }

  // Check most recent rejected application against 30-day cooldown
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const latestRejected = [...list].sort(
    (a, b) => new Date(b.rejectedAt || b.updatedAt || b.createdAt || 0) - new Date(a.rejectedAt || a.updatedAt || a.createdAt || 0)
  )[0];

  const rejTime = new Date(latestRejected.rejectedAt || latestRejected.updatedAt || latestRejected.createdAt || 0).getTime();
  const cooldownMs = REJECT_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const elapsed = nowMs - rejTime;

  if (Number.isFinite(rejTime) && elapsed < cooldownMs) {
    const retryAfterDays = Math.max(1, Math.ceil((cooldownMs - elapsed) / (24 * 60 * 60 * 1000)));
    return {
      ok: false,
      code: "REAPPLY_COOLDOWN",
      retryAfterDays,
      message: `A previous application was declined. You may reapply in ${retryAfterDays} day${retryAfterDays === 1 ? "" : "s"}.`,
    };
  }

  return { ok: true };
}
