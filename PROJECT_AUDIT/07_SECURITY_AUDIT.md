# 07 — Authentication & Security Audit Report

> **Zero Secrets Policy:** No real credentials, API keys, hashes, database URIs, or production tokens appear anywhere in this document.

---

## 1. Security Posture Overview

The codebase already incorporates several strong defensive engineering patterns:
- **HMAC-SHA256 Customer Lookup Key** (`src/lib/customerId.js`) instead of storing raw PII hashes plaintext-searchable, paired with `auditLogs` scrubbing sensitive keys (`dob`, `aadhaar`, `shareCode`, `token`, `secret`, `password`).
- **Private Vercel Blob Isolation** (`src/lib/privateStorage.js` + `src/app/api/files/[id]/route.js`) using unpredictable `private/<folder>/<16B_hex>.<ext>` keys, binary magic-byte inspection (`fileValidation.js`), and server-authorized streaming with `Cache-Control: private, no-store`.
- **Constant-Time Signature Checks** (`crypto.timingSafeEqual`) on Razorpay checkout verification, Razorpay webhooks, and onboarding verification cookies.
- **XXE / Untrusted-Cert Protection in Aadhaar e-KYC** (`src/lib/aadhaarOffline.js`): rejects `<!DOCTYPE` / `<!ENTITY`, caps ZIP entries/size, checks 90-day freshness, and enforces `getCertFromKeyInfo: () => null`.
- **HTTP Security Headers** (`next.config.mjs`): `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.

However, several **Critical**, **High**, **Medium**, and **Low** vulnerabilities were confirmed across authorization, PII handling, feature-flag bypasses, file uploads, and configuration defaults.

---

## 2. Classified Security Findings

### CRITICAL Severity

| ID | Category | Location | Finding & Impact | Recommended Remediation |
|---|---|---|---|---|
| **SEC-01** | Broken Access Control / Data Leak | `src/lib/models/enrollment.js:95-98` + `src/app/user/training/page.js:34` | `getEnrollmentsByUserId(userId)` ignores `userId` and returns **all enrollments in MongoDB** (`col.find({})`), exposing all customers' package names, statuses, emails/names, and trainer assignments to any authenticated user visiting `/user/training`. | Scope query strictly by verified customer/email/user ownership, verify `FEATURES.directBooking`, and restrict `/user/training` cleanly. |
| **SEC-02** | Aadhaar XMLDSig Verification Disabled in Config | `src/lib/features.js:16` + `src/lib/aadhaarOffline.js:149,298` | `FEATURES.aadhaarSignatureCheck` is set to **`false`**, causing `verifyAndExtractAadhaarOffline` to skip cryptographic XML digital signature verification and return `verification: "manual"`. An attacker can craft an arbitrary unsigned/tampered XML inside a ZIP and pass automated name/DOB extraction. | Set `FEATURES.aadhaarSignatureCheck = true` in production (keeping manual review fallback only for verified cert-rotation emergencies) and pass explicit cert enforcement in tests. |

### HIGH Severity

| ID | Category | Location | Finding & Impact | Recommended Remediation |
|---|---|---|---|---|
| **SEC-03** | Sensitive Identity / Hash PII Leak | `src/app/api/user/onboarding/route.js:112` | Returns unredacted `result.customer` (`{ ok: true, customer: result.customer }`) instead of `serializeCustomerForRole(result.customer, "user")`, leaking `lookupKeyHash`, `dob`, `aadhaarLast4`, `aadhaarFileId`, and `aadhaarPhotoFileId` in the API response. | Wrap returned customer object with `serializeCustomerForRole(result.customer, "user")` identically to `GET /api/user/onboarding` and `POST /api/sales/leads/[id]/onboarding/fill`. |
| **SEC-04** | Broken Video Access Authorization | `src/app/user/videos/[videoId]/page.js:44-50` | Page omits `auth()` check and `getVideoAccess()` is stubbed to unconditionally return `{ isDemo: false, hasAccess: true }` (ignoring imported `hasUnlockedTrainerVideos`), letting any user (or unauthenticated prefetch) view any approved premium trainer video directly by URL ID. | Enforce `auth()`, check `hasUnlockedTrainerVideos` (plus active enrollment linkage), and redirect unauthorized visitors. |
| **SEC-05** | Unauthenticated Trainer PII Disclosure (Verified Live) | `src/app/api/trainers/public/route.js:25,38` | Public API returns listed trainers' personal **`email` and `phone`** in clear JSON (`200 OK` verified live on `localhost:3005`), contradicting `sanitizeTrainerProfileForRole(p, "public")` which explicitly strips them. Enables scraping/spam/social engineering. | Remove `email` and `phone` from `/api/trainers/public` response (or call `sanitizeTrainerProfileForRole(profile, "public")`). |
| **SEC-06** | Unvalidated Arbitrary Binary Upload | `src/app/api/trainer/videos/upload/route.js` | Streams raw `request.body` to **public** Vercel Blob (`access: "public"`) using unsanitized `?filename=` query parameter with **no MIME/extension allowlist, no magic-byte check, and no max file size limit**. Authenticated trainers could host arbitrary HTML/SVG/executables or exhaust Blob storage. | Enforce strict video MIME/extension allowlist (`mp4`/`webm`/`mov`), sanitize filename, enforce max byte limit (`ReadableStream` byte cap or Blob client upload token with `allowedContentTypes` & `maximumSizeInBytes`). |
| **SEC-07** | Arbitrary Field Injection in Gym PATCH | `src/app/api/admin/gyms/[id]/route.js` | Passes unvalidated raw `request.json()` body directly into `updateGym(id, body)` (`$set: { ...data }`), allowing overwriting internal fields such as `ownerId`, `createdAt`, or crashing on `_id`. | Explicitly whitelist mutable fields (`name`, `location`, `address`, `description`, `image`, `amenities`, `phone`) and validate URLs with `isSafeMediaUrl`. |
| **SEC-08** | Route-Level Feature Flag Bypasses (`gyms` & `trainerVerification`) | `/gyms*`, `/admin/gyms`, `/gym-owner/*`, `/api/gyms/public`, `/admin/compliance`, `/admin/applications*`, `/trainer/onboarding` | `FEATURES.gyms = false` and `FEATURES.trainerVerification = false` hide sidebar links only; underlying pages and APIs remain directly reachable (`HTTP 200` on `/gyms` and `/api/gyms/public` verified live). Also `/user/*` in `auth.config.js` permits any role (`sales`, `trainer`, `admin`) rather than `"user"`. | Guard disabled feature routes & APIs with `notFound()` / `404` checks, and tighten role boundaries where appropriate. |

### MEDIUM Severity

| ID | Category | Location | Finding & Impact | Recommended Remediation |
|---|---|---|---|---|
| **SEC-09** | Hardcoded Fallback Cookie Signing Key | `src/lib/onboardingCookie.js` | Falls back to `"dev-fallback-onboarding-key"` if both `AUTH_SECRET` and `CUSTOMER_KEY_SECRET` are unset. In a misconfigured deploy, onboarding phone-verification cookies could be forged. | Fail closed in production (`NODE_ENV === "production"`) when signing secrets are missing. |
| **SEC-10** | Turnstile Bot Protection Mismatch | `src/app/api/demo-requests/route.js` vs `src/components/booking/DemoRequestForm.jsx` | Backend enforces `verifyTurnstileIfConfigured` when `TURNSTILE_SECRET_KEY` is set, while `/book-demo` renders **no Turnstile widget** (`0` iframes verified in browser). Either Turnstile cannot be enabled in prod (breaking `/book-demo`) or bot protection stays disabled. | Mount Cloudflare Turnstile widget on `DemoRequestForm.jsx` whenever `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is configured. |
| **SEC-11** | Missing Password Complexity & Brute-Force Guard on Password Change | `src/app/api/user/settings/route.js` | `PUT /api/user/settings` permits 6-character passwords (weaker than `>= 8` on `/register`, `/set-password`, `/admin/users`) and has **no rate limit** on `currentPassword` verification attempts. Also `/register` UI suggests `6` chars while API enforces `8`. | Standardize `>= 8` char minimum everywhere and apply `consumeRateLimit` to `PUT /api/user/settings`. |
| **SEC-12** | Unvalidated `ObjectId` & Malformed JSON Handling (`500` Crashes) | `user.js`, `booking.js`, `gym.js`, `/api/trainers/public`, and multiple `await request.json()` APIs | Malformed `id` params hit `new ObjectId(id)` without `ObjectId.isValid(id)` -> `BSONError` 500s; multiple `POST`/`PATCH` handlers omit `try/catch` around `request.json()`. | Add `ObjectId.isValid` guards returning `400`/`404` and safe JSON body parsing middleware/helper. |
| **SEC-13** | Compliance Cron Unconfigured (`503` Verified Live) | `src/app/api/cron/trainer-compliance/route.js` + `vercel.json` | Live probe to `GET /api/cron/trainer-compliance` returned **`503 {"error":"CRON_SECRET is not configured."}`**. Additionally, `models/trainerProfile.js` hardcodes `{ expiryIsStrike: false }` instead of reading `settings.compliance`. | Configure `CRON_SECRET` in environment/Vercel secrets and wire `getComplianceSettings()` into cron evaluation. |
| **SEC-14** | Missing Unique DB Index on `users.email` & Rate-Limit Upsert Race | `src/lib/models/user.js`, `src/lib/models/rateLimit.js` | `users` has no unique index on `email`, making concurrent registrations vulnerable to duplicate accounts (`createUser` check-then-insert). `rateLimit.js` has a window-reset race allowing simultaneous bursts to overwrite `count: 1`. | Add `ensureIndexes()` creating `{ email: 1 }, { unique: true }` on `users`, `{ userId: 1 }, { unique: true }` on `trainerProfiles`, and use atomic `$inc` with `findOneAndUpdate`. |
| **SEC-15** | Non-Atomic Role Promotion Before Existence Check | `src/app/api/admin/gyms/[id]/assign-owner/route.js` | Sets target user's `role` to `"gym-owner"` *before* verifying whether the gym ID exists or is valid. Failed assignment leaves user promoted. | Validate `ObjectId.isValid(id)` and verify gym exists before promoting user role. |
| **SEC-16** | Weak Validation on Legacy Direct Booking & Review APIs | `src/app/api/bookings/route.js`, `src/app/api/reviews/route.js`, `src/app/api/trainers/[id]/availability/route.js` | `POST /api/bookings` omits `type`/`date`/`time` format checks; `POST /api/reviews` omits `Number.isInteger(rating)` & `comment` length cap; `availability` ignores `directBooking` flag and checks `bookings` not `demoBookings`. | Keep `FEATURES.directBooking = false` until refactored and add strict schema/type validation. |

### LOW Severity

| ID | Category | Location | Finding & Impact | Recommended Remediation |
|---|---|---|---|---|
| **SEC-17** | Missing Security Headers (CSP) & Permissive `next/image` Remotes | `next.config.mjs` | Sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, **lacks `Content-Security-Policy` (CSP)** and `Strict-Transport-Security`. Also `/admin/users` `UsersTable` button mislabeled `"Create Sales Account"`. | Add tuned `Content-Security-Policy` allowing Razorpay Checkout, YouTube, Google OAuth, Turnstile, and Vercel Blob origins. |
| **SEC-18** | Predictable Weak PRNG for Payout IDs & Orphan KYC Blobs | `src/lib/models/payout.js`, `src/lib/models/trainerProfile.js` | `payoutId` uses `Math.random().toString(36)` (no unique index); `saveTrainerAadhaarVerification` uploads KYC blobs before checking ZIP/XML validity, leaving orphan blobs in Private Blob on typos. | Use `crypto.randomBytes(3)` (`PO-SESS-6HEX` + unique index) and validate Aadhaar ZIP/XML *before* uploading blobs (matching `customer.js`). |
| **SEC-19** | Auth.js `role === "admin"` Inconsistent Scoping on Trainer/Booking APIs | `/api/trainer/videos/[id]`, `/api/bookings/[id]`, `/api/trainer/earnings`, `/api/trainer/onboarding/*` | Pages permit `admin`, yet some APIs return `401`/`403` (`earnings`, `onboarding/*`) or silently scope by `session.user.id` (`videos/[id]`, `bookings/[id]`) instead of target owner. | Align page and API RBAC matrices intentionally. |
