// Pure customer matching and onboarding gate rules.

import { normalizeLatinText } from "./customerId.js";

function normalizeLast10(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function phonesMatch(a, b) {
  const da = String(a || "").replace(/\D/g, "");
  const db = String(b || "").replace(/\D/g, "");
  if (!da || !db) return false;
  if (da === db) return true;
  const la = normalizeLast10(da);
  const lb = normalizeLast10(db);
  return la.length >= 8 && la === lb;
}

export function namesMatch(a, b) {
  const na = normalizeLatinText(a);
  const nb = normalizeLatinText(b);
  return Boolean(na && nb && na === nb);
}

/**
 * Determines whether an existing customer qualifies as "returning".
 * Section 3.6:
 * - Returning ONLY if that customer previously had a package where a trainer was approved
 *   (enrollment Active or Completed, or an Approved trial attempt).
 * - Demo-only customers stay "new" (normal 3-attempt trial).
 * - Previously Refunded customers (without an approved trainer) stay "new" and get flagged
 *   for admin only (`refundedBefore: true`).
 */
export function hasApprovedTrainerHistory(enrollments = []) {
  return enrollments.some(
    (e) =>
      e.status === "Active" ||
      e.status === "Completed" ||
      (e.attempts || []).some((a) => a.status === "Approved")
  );
}

export function hasRefundedHistory(enrollments = []) {
  return enrollments.some((e) => e.status === "Refunded");
}

/**
 * Evaluates existing customers matching the same `lookupKeyHash`.
 */
export function evaluateCustomerMatch({
  existingCustomers = [],
  enrollmentsByCustomerId = {},
  formName,
  formPhone,
}) {
  if (!existingCustomers || existingCustomers.length === 0) {
    return {
      matchStatus: "new",
      customerType: "new",
      startMode: "trial",
      matchedCustomer: null,
      refundedBefore: false,
      possibleMatches: [],
    };
  }

  const exact = existingCustomers.find(
    (c) => namesMatch(c.fullName, formName) && phonesMatch(c.phoneE164 || c.phone, formPhone)
  );

  if (!exact) {
    return {
      matchStatus: "possible",
      customerType: "new",
      startMode: null,
      matchedCustomer: null,
      refundedBefore: false,
      possibleMatches: existingCustomers,
    };
  }

  const enrollments = enrollmentsByCustomerId[exact.customerId] || [];
  const returning = hasApprovedTrainerHistory(enrollments);
  const refundedBefore = hasRefundedHistory(enrollments);

  return {
    matchStatus: returning ? "returning" : "new",
    customerType: returning ? "returning" : "new",
    startMode: returning ? "direct" : "trial",
    matchedCustomer: exact,
    refundedBefore,
    possibleMatches: [],
  };
}

/**
 * Server-side onboarding gate before Start Trial or Start Package for main-package leads.
 */
export function checkOnboardingGate(lead, { customerOnboardingEnabled = false } = {}) {
  if (!customerOnboardingEnabled) return { ok: true };
  if (!lead || lead.packageType !== "main") return { ok: true };

  if (lead.matchStatus === "possible") {
    return {
      ok: false,
      code: "POSSIBLE_MATCH_PENDING",
      message: "Possible customer match is awaiting admin review before starting the package.",
    };
  }

  if (lead.onboardingStatus !== "complete") {
    return {
      ok: false,
      code: "ONBOARDING_REQUIRED",
      message: "Customer onboarding must be completed before starting a trial or package.",
    };
  }

  return { ok: true };
}
