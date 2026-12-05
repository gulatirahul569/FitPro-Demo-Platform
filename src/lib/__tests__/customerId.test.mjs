import test from "node:test";
import assert from "node:assert/strict";
import {
  parseCustomerDob,
  extractCustomerInitials,
  buildCustomerLookupKey,
  hashCustomerLookupKey,
  maskAadhaarLast4,
  serializeCustomerForRole,
} from "../customerId.js";

test("parseCustomerDob supports ISO and DD-MM-YYYY formats and rejects invalid calendar dates", () => {
  assert.deepEqual(parseCustomerDob("1990-02-09"), { iso: "1990-02-09", mmdd: "0209" });
  assert.deepEqual(parseCustomerDob("09-02-1990"), { iso: "1990-02-09", mmdd: "0209" });
  assert.deepEqual(parseCustomerDob("09/02/1990"), { iso: "1990-02-09", mmdd: "0209" });
  assert.equal(parseCustomerDob("31-02-1990"), null);
  assert.equal(parseCustomerDob("not-a-date"), null);
});

test("extractCustomerInitials handles accents, multi-word, one-word, and non-Latin names", () => {
  assert.equal(extractCustomerInitials("Rahul Gupta"), "RG");
  assert.equal(extractCustomerInitials("  Rahul   Kumar   Gupta  "), "RG");
  assert.equal(extractCustomerInitials("José García"), "JG");
  assert.equal(extractCustomerInitials("Élodie"), "EE");
  assert.equal(extractCustomerInitials("Madonna"), "MM");
  assert.equal(extractCustomerInitials("राहुल गुप्ता"), "XX");
  assert.equal(extractCustomerInitials("राहुल गुप्ता (Rahul Gupta)"), "RG");
  assert.equal(extractCustomerInitials("राहुल गुप्ता", "Rahul Gupta"), "RG");
});

test("buildCustomerLookupKey formats MMDD + last4 + initials and hashCustomerLookupKey uses HMAC-SHA256", () => {
  const key = buildCustomerLookupKey({
    dob: "09-02-1990",
    aadhaarLast4: "4558",
    name: "Rahul Gupta",
  });
  assert.equal(key, "02094558RG");

  const h1 = hashCustomerLookupKey(key, "secret-key-1");
  const h2 = hashCustomerLookupKey(key, "secret-key-2");
  assert.equal(h1.length, 64);
  assert.notEqual(h1, h2);
  assert.throws(() => hashCustomerLookupKey(key, ""), /CUSTOMER_KEY_SECRET_MISSING/);
});

test("serializeCustomerForRole never exposes dob, raw aadhaarLast4, or lookupKeyHash outside admin", () => {
  const full = {
    customerId: "CUST-1",
    fullName: "Asha Rao",
    phone: "9876543210",
    phoneE164: "+919876543210",
    email: "asha@x.com",
    address: "12 MG Road",
    pinCode: "132103",
    dob: "1990-02-09",
    aadhaarLast4: "4558",
    lookupKeyHash: "abc123",
    goal: "Weight loss",
    healthNotes: "Knee pain",
    emergencyContact: { name: "Ravi", phone: "9876500000" },
    onboardingStatus: "complete",
  };

  const salesView = serializeCustomerForRole(full, "sales");
  assert.equal(salesView.dob, undefined);
  assert.equal(salesView.aadhaarLast4, undefined);
  assert.equal(salesView.lookupKeyHash, undefined);
  assert.equal(salesView.aadhaarMasked, "XXXX 4558");

  const trainerView = serializeCustomerForRole(full, "trainer");
  assert.equal(trainerView.dob, undefined);
  assert.equal(trainerView.aadhaarLast4, undefined);
  assert.equal(trainerView.lookupKeyHash, undefined);
  assert.equal(trainerView.aadhaarMasked, undefined);
  assert.equal(trainerView.healthNotes, "Knee pain");
  assert.deepEqual(trainerView.emergencyContact, { name: "Ravi", phone: "9876500000" });

  const adminView = serializeCustomerForRole(full, "admin");
  assert.equal(adminView.dob, "1990-02-09");
  assert.equal(adminView.aadhaarLast4, "4558");
  assert.equal(maskAadhaarLast4("4558"), "XXXX 4558");
});
