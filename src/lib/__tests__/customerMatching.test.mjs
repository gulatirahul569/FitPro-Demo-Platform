import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCustomerMatch, checkOnboardingGate } from "../customerMatching.js";

test("evaluateCustomerMatch classifies new, returning, demo-only, refunded, and possible collisions", () => {
  // No prior customer
  const fresh = evaluateCustomerMatch({
    existingCustomers: [],
    enrollmentsByCustomerId: {},
    formName: "Asha Rao",
    formPhone: "9876543210",
  });
  assert.equal(fresh.matchStatus, "new");
  assert.equal(fresh.startMode, "trial");

  const existing = { customerId: "C1", fullName: "Asha Rao", phone: "9876543210", phoneE164: "+919876543210" };

  // Demo-only customer (no enrollments) -> treated as new (trial)
  const demoOnly = evaluateCustomerMatch({
    existingCustomers: [existing],
    enrollmentsByCustomerId: { C1: [] },
    formName: "asha   rao",
    formPhone: "+91 9876543210",
  });
  assert.equal(demoOnly.matchStatus, "new");
  assert.equal(demoOnly.startMode, "trial");
  assert.equal(demoOnly.matchedCustomer.customerId, "C1");

  // Returning customer (previously had Active or Completed package)
  const returning = evaluateCustomerMatch({
    existingCustomers: [existing],
    enrollmentsByCustomerId: { C1: [{ status: "Completed", attempts: [] }] },
    formName: "Asha Rao",
    formPhone: "9876543210",
  });
  assert.equal(returning.matchStatus, "returning");
  assert.equal(returning.customerType, "returning");
  assert.equal(returning.startMode, "direct");

  // Previously refunded without approved trainer -> new (trial) + admin refundedBefore flag
  const refunded = evaluateCustomerMatch({
    existingCustomers: [existing],
    enrollmentsByCustomerId: { C1: [{ status: "Refunded", attempts: [{ status: "Rejected" }] }] },
    formName: "Asha Rao",
    formPhone: "9876543210",
  });
  assert.equal(refunded.matchStatus, "new");
  assert.equal(refunded.startMode, "trial");
  assert.equal(refunded.refundedBefore, true);

  // Key collision where phone or name differs -> possible match awaiting admin
  const possible = evaluateCustomerMatch({
    existingCustomers: [existing],
    enrollmentsByCustomerId: { C1: [{ status: "Active" }] },
    formName: "Asha Rao",
    formPhone: "9999999999",
  });
  assert.equal(possible.matchStatus, "possible");
  assert.equal(possible.startMode, null);
  assert.equal(possible.possibleMatches.length, 1);
});

test("checkOnboardingGate blocks incomplete or possible-match main leads when enabled", () => {
  assert.equal(checkOnboardingGate({ packageType: "main", onboardingStatus: "not_started" }, { customerOnboardingEnabled: false }).ok, true);
  assert.equal(checkOnboardingGate({ packageType: "demo", onboardingStatus: "not_started" }, { customerOnboardingEnabled: true }).ok, true);

  const blockedIncomplete = checkOnboardingGate({ packageType: "main", onboardingStatus: "pending" }, { customerOnboardingEnabled: true });
  assert.equal(blockedIncomplete.ok, false);
  assert.equal(blockedIncomplete.code, "ONBOARDING_REQUIRED");

  const blockedPossible = checkOnboardingGate({ packageType: "main", onboardingStatus: "complete", matchStatus: "possible" }, { customerOnboardingEnabled: true });
  assert.equal(blockedPossible.ok, false);
  assert.equal(blockedPossible.code, "POSSIBLE_MATCH_PENDING");

  const allowed = checkOnboardingGate({ packageType: "main", onboardingStatus: "complete", matchStatus: "new" }, { customerOnboardingEnabled: true });
  assert.equal(allowed.ok, true);
});
