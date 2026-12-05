import { randomBytes } from "crypto";

// Pure rules for trainer compliance strikes, 30-day police verification clock,
// and 6-month document renewal reminders.

export const STRIKE_TYPES = ["details_mismatch", "police_overdue", "expiry_overdue"];
export const POLICE_WINDOW_DAYS = 30;
export const DOCUMENT_VALIDITY_MONTHS = 6;
export const POLICE_REMINDER_ELAPSED_DAYS = [0, 7, 15, 25, 29];
export const EXPIRY_REMINDER_REMAINING_DAYS = [30, 15, 7];

const DAY_MS = 24 * 60 * 60 * 1000;

export function addMonths(date, months = DOCUMENT_VALIDITY_MONTHS) {
  const d = new Date(date);
  const targetMonth = d.getUTCMonth() + months;
  const day = d.getUTCDate();
  const res = new Date(Date.UTC(d.getUTCFullYear(), targetMonth, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()));
  const lastDayOfMonth = new Date(Date.UTC(res.getUTCFullYear(), res.getUTCMonth() + 1, 0)).getUTCDate();
  res.setUTCDate(Math.min(day, lastDayOfMonth));
  return res;
}

export function addDays(date, days) {
  return new Date(new Date(date).getTime() + days * DAY_MS);
}

export function getPoliceCountdown(profile, now = new Date()) {
  const verifiedAt = profile?.verification?.verifiedAt ? new Date(profile.verification.verifiedAt) : null;
  const policeDueAt = profile?.verification?.policeDueAt
    ? new Date(profile.verification.policeDueAt)
    : verifiedAt
      ? addDays(verifiedAt, POLICE_WINDOW_DAYS)
      : null;

  if (!verifiedAt || !policeDueAt) {
    return { active: false, daysElapsed: 0, daysLeft: null, isOverdue: false, policeDueAt: null };
  }

  if (profile?.verification?.policeApprovedAt) {
    return { active: false, daysElapsed: 0, daysLeft: null, isOverdue: false, policeDueAt };
  }

  const nowMs = new Date(now).getTime();
  const elapsedMs = Math.max(0, nowMs - verifiedAt.getTime());
  const daysElapsed = Math.floor(elapsedMs / DAY_MS);
  const remainingMs = policeDueAt.getTime() - nowMs;
  const daysLeft = Math.max(0, Math.ceil(remainingMs / DAY_MS));
  const isOverdue = remainingMs <= 0;

  return { active: true, daysElapsed, daysLeft, isOverdue, policeDueAt };
}

export function buildStrike({
  strikeId = `STR-${randomBytes(4).toString("hex").toUpperCase()}`,
  type,
  reason,
  actor = { id: "system", name: "System" },
  now = new Date(),
}) {
  if (!STRIKE_TYPES.includes(type)) {
    throw new Error(`Invalid strike type: ${type}`);
  }
  const cleanReason = String(reason || "").trim().slice(0, 500);
  if (!cleanReason) {
    throw new Error("A strike reason is required.");
  }

  return {
    strikeId,
    type,
    reason: cleanReason,
    date: now,
    actorId: actor.id || "system",
    actorName: actor.name || "System",
    active: true,
    removedAt: null,
    removedBy: null,
    removedByName: null,
    removalNote: "",
  };
}

/**
 * Pure mapping from a strike event to its profile effects.
 * Only `police_overdue` automatically delists and suspends the trainer.
 */
export function applyStrikeToProfile(profile, strike, { now = new Date() } = {}) {
  const strikes = [...(profile?.strikes || []), strike];
  const next = {
    ...profile,
    strikes,
    updatedAt: now,
  };

  let autoDelisted = false;

  if (strike.type === "details_mismatch") {
    const currentStage = profile?.onboardingStage || "onboarding";
    next.verification = {
      ...(profile?.verification || {}),
      detailsMismatchFlagged: true,
      mismatchNote: strike.reason,
      mismatchAt: now,
    };
    if (["onboarding_submitted", "listing_requested"].includes(currentStage)) {
      next.onboardingStage = "onboarding";
    }
  } else if (strike.type === "police_overdue" || strike.type === "expiry_overdue") {
    autoDelisted = Boolean(profile?.isListed) || profile?.onboardingStage !== "suspended";
    next.isListed = false;
    next.suspendedAt = profile?.suspendedAt || now;
    next.suspendedReason = strike.reason;
    next.onboardingStage = "suspended";
    if (profile?.listingStatus === "pending") {
      next.listingStatus = "rejected";
      next.listingAdminNote = strike.reason;
    }
  }

  return { profile: next, autoDelisted };
}

export function removeStrikeFromProfile(profile, strikeId, { note, actor, now = new Date() }) {
  const cleanNote = String(note || "").trim().slice(0, 500);
  if (!cleanNote) {
    throw new Error("A written note is required to remove a strike.");
  }

  let found = false;
  const strikes = (profile?.strikes || []).map((s) => {
    if (s.strikeId === strikeId && s.active !== false) {
      found = true;
      return {
        ...s,
        active: false,
        removedAt: now,
        removedBy: actor?.id || "admin",
        removedByName: actor?.name || "Admin",
        removalNote: cleanNote,
      };
    }
    return s;
  });

  if (!found) {
    throw new Error("Active strike not found.");
  }

  return {
    ...profile,
    strikes,
    updatedAt: now,
  };
}

export function getActiveStrikes(profile) {
  return (profile?.strikes || []).filter((s) => s.active !== false);
}

/**
 * Pure evaluator for daily compliance cron job.
 * Checks which police countdown alerts, overdue strikes, and expiry alerts are due,
 * guaranteeing idempotency via `profile.remindersSent` and active strikes.
 */
export function evaluateTrainerCompliance(profile, now = new Date(), { expiryIsStrike = false } = {}) {
  const sentSet = new Set(profile?.remindersSent || []);
  const newReminders = [];
  const alerts = [];
  let shouldStrikePoliceOverdue = false;
  let shouldDelistExpired = false;
  let shouldStrikeExpiry = false;

  const v = profile?.verification || {};
  const stage = profile?.onboardingStage || "";
  const isSuspended = Boolean(profile?.suspendedAt) || stage === "suspended";

  // 1. 30-day police verification countdown (only while verified & no approved police doc & not suspended)
  if (v.verifiedAt && !v.policeApprovedAt && !isSuspended) {
    const countdown = getPoliceCountdown(profile, now);

    if (countdown.isOverdue) {
      const alreadyStruck = (profile?.strikes || []).some(
        (s) => s.type === "police_overdue" && s.active !== false
      );
      if (!alreadyStruck && !sentSet.has("police_overdue_30")) {
        shouldStrikePoliceOverdue = true;
        newReminders.push("police_overdue_30");
      }
    } else {
      // Find all milestone days passed up to today (days 0, 7, 15, 25, 29)
      for (const milestoneDay of POLICE_REMINDER_ELAPSED_DAYS) {
        if (countdown.daysElapsed >= milestoneDay) {
          const key = `police_day_${milestoneDay}`;
          if (!sentSet.has(key)) {
            newReminders.push(key);
            alerts.push({
              kind: "police_countdown",
              key,
              daysElapsed: milestoneDay,
              daysLeft: Math.max(1, POLICE_WINDOW_DAYS - milestoneDay),
            });
          }
        }
      }
    }
  }

  // 2. 6-month renewal checks for selfie and police verification
  const nowMs = new Date(now).getTime();
  const docs = [
    { docType: "selfie", expiresAt: v.selfieExpiresAt, approvedAt: v.selfieApprovedAt },
    { docType: "police", expiresAt: v.policeExpiresAt, approvedAt: v.policeApprovedAt },
  ];

  for (const doc of docs) {
    if (!doc.approvedAt || !doc.expiresAt) continue;
    const expDate = new Date(doc.expiresAt);
    const expMs = expDate.getTime();
    if (Number.isNaN(expMs)) continue;

    const cycleTag = expDate.toISOString().slice(0, 10);
    const remainingDays = Math.ceil((expMs - nowMs) / DAY_MS);

    if (expMs <= nowMs) {
      const expiredKey = `${doc.docType}_expired_${cycleTag}`;
      if (!sentSet.has(expiredKey)) {
        newReminders.push(expiredKey);
        shouldDelistExpired = true;
        alerts.push({ kind: "document_expired", docType: doc.docType, key: expiredKey });
        if (expiryIsStrike) shouldStrikeExpiry = true;
      } else if (profile?.isListed) {
        shouldDelistExpired = true;
      }
    } else {
      for (const threshold of EXPIRY_REMINDER_REMAINING_DAYS) {
        if (remainingDays <= threshold) {
          const remKey = `${doc.docType}_expiry_${threshold}_${cycleTag}`;
          if (!sentSet.has(remKey)) {
            newReminders.push(remKey);
            alerts.push({
              kind: "expiry_reminder",
              docType: doc.docType,
              daysLeft: remainingDays,
              threshold,
              key: remKey,
            });
          }
        }
      }
    }
  }

  return {
    alerts,
    newReminders,
    shouldStrikePoliceOverdue,
    shouldDelistExpired,
    shouldStrikeExpiry,
  };
}
