// Mobile-number rules per country. min/max = digits AFTER the country code.
// `pattern` checks the national number (mobile ranges only).
export const COUNTRIES = [
  { iso: "IN", name: "India", dial: "91", min: 10, max: 10, pattern: /^[6-9]\d{9}$/, example: "98765 43210" },
  { iso: "US", name: "United States", dial: "1", min: 10, max: 10, pattern: /^[2-9]\d{9}$/, example: "202 555 0123" },
  { iso: "CA", name: "Canada", dial: "1", min: 10, max: 10, pattern: /^[2-9]\d{9}$/, example: "416 555 0123" },
  { iso: "GB", name: "United Kingdom", dial: "44", min: 10, max: 10, pattern: /^7\d{9}$/, example: "7911 123456" },
  { iso: "AE", name: "United Arab Emirates", dial: "971", min: 9, max: 9, pattern: /^5\d{8}$/, example: "50 123 4567" },
  { iso: "SA", name: "Saudi Arabia", dial: "966", min: 9, max: 9, pattern: /^5\d{8}$/, example: "51 234 5678" },
  { iso: "QA", name: "Qatar", dial: "974", min: 8, max: 8, pattern: /^[3567]\d{7}$/, example: "3312 3456" },
  { iso: "KW", name: "Kuwait", dial: "965", min: 8, max: 8, pattern: /^[569]\d{7}$/, example: "5012 3456" },
  { iso: "OM", name: "Oman", dial: "968", min: 8, max: 8, pattern: /^[79]\d{7}$/, example: "9212 3456" },
  { iso: "BH", name: "Bahrain", dial: "973", min: 8, max: 8, pattern: /^[36]\d{7}$/, example: "3600 1234" },
  { iso: "PK", name: "Pakistan", dial: "92", min: 10, max: 10, pattern: /^3\d{9}$/, example: "301 2345678" },
  { iso: "BD", name: "Bangladesh", dial: "880", min: 10, max: 10, pattern: /^1\d{9}$/, example: "1812 345678" },
  { iso: "NP", name: "Nepal", dial: "977", min: 10, max: 10, pattern: /^9\d{9}$/, example: "984 1234567" },
  { iso: "LK", name: "Sri Lanka", dial: "94", min: 9, max: 9, pattern: /^7\d{8}$/, example: "71 234 5678" },
  { iso: "SG", name: "Singapore", dial: "65", min: 8, max: 8, pattern: /^[89]\d{7}$/, example: "8123 4567" },
  { iso: "MY", name: "Malaysia", dial: "60", min: 9, max: 10, pattern: /^1\d{8,9}$/, example: "12 345 6789" },
  { iso: "AU", name: "Australia", dial: "61", min: 9, max: 9, pattern: /^4\d{8}$/, example: "412 345 678" },
  { iso: "DE", name: "Germany", dial: "49", min: 10, max: 11, pattern: /^1\d{9,10}$/, example: "151 23456789" },
  { iso: "FR", name: "France", dial: "33", min: 9, max: 9, pattern: /^[67]\d{8}$/, example: "6 12 34 56 78" },
];

export const DEFAULT_COUNTRY = "IN";

export function getCountry(iso) {
  return COUNTRIES.find((c) => c.iso === iso) || COUNTRIES[0];
}

// Returns only the national digits. Handles pasted "+91 98765 43210", "09876543210", etc.
export function normalizePhone(raw, iso = DEFAULT_COUNTRY) {
  const c = getCountry(iso);
  const fits = (n) => n.length >= c.min && n.length <= c.max;
  let d = String(raw || "").replace(/\D/g, "");

  // Pasted with country code
  if (!fits(d) && d.startsWith(c.dial) && fits(d.slice(c.dial.length))) {
    d = d.slice(c.dial.length);
  }
  // Leading 0 (trunk prefix)
  if (!fits(d) && d.startsWith("0") && fits(d.slice(1))) {
    d = d.slice(1);
  }
  return d;
}

export function isValidPhone(raw, iso = DEFAULT_COUNTRY) {
  const c = getCountry(iso);
  return c.pattern.test(normalizePhone(raw, iso));
}

export function phoneError(raw, iso = DEFAULT_COUNTRY) {
  const c = getCountry(iso);
  if (!String(raw || "").trim()) return "Phone number is required.";
  if (isValidPhone(raw, iso)) return "";
  const len = c.min === c.max ? `${c.min}-digit` : `${c.min}-${c.max} digit`;
  return `Enter a valid ${len} mobile number for ${c.name}.`;
}

// "+919876543210"
export function toE164(raw, iso = DEFAULT_COUNTRY) {
  const c = getCountry(iso);
  return `+${c.dial}${normalizePhone(raw, iso)}`;
}