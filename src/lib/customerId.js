import { createHmac } from "crypto";

// Pure Customer ID builder & sensitive customer field redactor.
// Format: MMDD of DOB + Aadhaar last 4 + first initial + last initial (e.g. 02094558RG).

const NON_LATIN_FALLBACK = "X";

/**
 * Parses DOB in DD-MM-YYYY, DD/MM/YYYY, or YYYY-MM-DD format.
 * Returns { iso: "YYYY-MM-DD", mmdd: "MMDD" } or null if invalid.
 */
export function parseCustomerDob(dob) {
  const raw = String(dob || "").trim();
  let year, month, day;

  let m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
  } else {
    m = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (!m) return null;
    day = Number(m[1]);
    month = Number(m[2]);
    year = Number(m[3]);
  }

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }

  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return {
    iso: `${year}-${mm}-${dd}`,
    mmdd: `${mm}${dd}`,
  };
}

/**
 * Strips combining accents and normalizes spacing/case for Latin names.
 */
export function normalizeLatinText(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function pickInitialFromToken(token) {
  const clean = normalizeLatinText(token);
  const latinMatch = clean.match(/[A-Z]/);
  return latinMatch ? latinMatch[0] : NON_LATIN_FALLBACK;
}

/**
 * Extracts first and last initials per Customer ID spec:
 * - Trim, uppercase, strip accents
 * - One-word names use the same initial twice
 * - Non-Latin names use Latin transliteration if available (explicit or parenthetical), otherwise "X"
 */
export function extractCustomerInitials(name, transliteratedName = "") {
  const raw = String(name || "").trim();
  const explicit = String(transliteratedName || "").trim();

  // Check if name has parenthetical Latin transliteration like "राहुल गुप्ता (Rahul Gupta)"
  let candidate = raw;
  const parenMatch = raw.match(/\(([^)]*[A-Za-z][^)]*)\)/);
  if (explicit && /[A-Za-z]/.test(explicit)) {
    candidate = explicit;
  } else if (parenMatch && !/[A-Za-z]/.test(raw.replace(parenMatch[0], ""))) {
    candidate = parenMatch[1];
  } else if (parenMatch) {
    // Strip parenthetical note when the main name is already Latin
    candidate = raw.replace(/\([^)]*\)/g, " ").trim();
  }

  const tokens = candidate
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^[^A-Za-z\p{L}]+|[^A-Za-z\p{L}]+$/gu, ""))
    .filter(Boolean);

  if (tokens.length === 0) {
    return `${NON_LATIN_FALLBACK}${NON_LATIN_FALLBACK}`;
  }

  if (tokens.length === 1) {
    const init = pickInitialFromToken(tokens[0]);
    return `${init}${init}`;
  }

  const first = pickInitialFromToken(tokens[0]);
  const last = pickInitialFromToken(tokens[tokens.length - 1]);
  return `${first}${last}`;
}

/**
 * Builds the plain admin lookup key (never stored in plain text or logged).
 * Example: dob "1990-02-09", aadhaarLast4 "4558", name "Rahul Gupta" -> "02094558RG".
 */
export function buildCustomerLookupKey({ dob, aadhaarLast4, name, transliteratedName = "" }) {
  const parsedDob = parseCustomerDob(dob);
  if (!parsedDob) {
    throw new Error("INVALID_DOB");
  }

  const last4 = String(aadhaarLast4 || "").trim();
  if (!/^\d{4}$/.test(last4)) {
    throw new Error("INVALID_AADHAAR_LAST4");
  }

  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw new Error("INVALID_NAME");
  }

  const initials = extractCustomerInitials(trimmedName, transliteratedName);
  return `${parsedDob.mmdd}${last4}${initials}`;
}

/**
 * Computes the HMAC-SHA256 hash of the Customer ID using CUSTOMER_KEY_SECRET.
 */
export function hashCustomerLookupKey(lookupKey, secret) {
  const keySecret = String(secret || "");
  if (!keySecret) {
    throw new Error("CUSTOMER_KEY_SECRET_MISSING");
  }
  return createHmac("sha256", keySecret).update(String(lookupKey)).digest("hex");
}

export function maskAadhaarLast4(last4) {
  const digits = String(last4 || "").trim();
  if (!/^\d{4}$/.test(digits)) return "";
  return `XXXX ${digits}`;
}

/**
 * Redacts sensitive customer fields (`dob`, `aadhaarLast4`, `lookupKeyHash`, etc.)
 * for non-admin roles.
 */
export function serializeCustomerForRole(customer, role) {
  if (!customer) return null;

  if (role === "admin") {
    return {
      ...customer,
      aadhaarMasked: maskAadhaarLast4(customer.aadhaarLast4),
    };
  }

  if (role === "sales") {
    return {
      customerId: customer.customerId,
      fullName: customer.fullName,
      onboardingStatus: customer.onboardingStatus || "not_started",
      aadhaarMasked: maskAadhaarLast4(customer.aadhaarLast4),
      verification: customer.verification || null,
      consentAt: customer.consentAt || null,
    };
  }

  if (role === "trainer") {
    // Section 3.7: assigned trainer sees only name, phone, address, goal, healthNotes, emergencyContact.
    return {
      customerId: customer.customerId,
      fullName: customer.fullName,
      phone: customer.phoneE164 || customer.phone || "",
      address: customer.address || "",
      pinCode: customer.pinCode || "",
      goal: customer.goal || "",
      healthNotes: customer.healthNotes || "",
      emergencyContact: customer.emergencyContact || null,
    };
  }

  // Logged-in customer viewing own onboarding status
  return {
    customerId: customer.customerId,
    fullName: customer.fullName,
    phone: customer.phoneE164 || customer.phone || "",
    email: customer.email || "",
    address: customer.address || "",
    pinCode: customer.pinCode || "",
    gender: customer.gender || "",
    goal: customer.goal || "",
    healthNotes: customer.healthNotes || "",
    emergencyContact: customer.emergencyContact || null,
    aadhaarMasked: maskAadhaarLast4(customer.aadhaarLast4),
    verification: customer.verification || null,
    onboardingStatus: customer.onboardingStatus || "not_started",
    consentAt: customer.consentAt || null,
  };
}
