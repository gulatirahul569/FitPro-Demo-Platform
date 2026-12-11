# 04 — Complete User Journey & Functional Flows

This document traces end-to-end interactions for every user role from UI trigger through API validation, MongoDB updates, notifications, response handling, and failure edge cases.

---

## 1. Role 1: Guest / Prospective Customer (Public Lead + Checkout)

### Journey: Discovery -> Book Demo / Main Package -> Payment -> Identity Onboarding

1. **Application Entry (`/`):**
   - Browser requests `/` -> `Home` Server Component renders static/SSR sections and `PackagesPreview` reads `listPackages({ type: "demo" })` from MongoDB `packages`.
   - Clicking `Packages` or `Book a Demo` navigates to `/packages` or `/book-demo`.
2. **BMI Exploration (`/bmi-calculator`):**
   - Client-only interactive calculation (`BmiCalculatorClient`); Metric/Imperial conversion and range validation happen locally with no backend calls.
3. **Package Checkout (`/book-demo` -> `DemoRequestForm.jsx`):**
   - User fills `name`, `phone` (`PhoneInput`), `email`, `address`, `packageSlug`, `goal`, up to 3 preferred `slots`, `notes`, `consent`.
   - **Click `"Proceed to Pay"` (`handleSubmit`)** -> Client validates fields + `validateSlots()` -> sends `POST /api/demo-requests`.
   - **Backend (`/api/demo-requests`):**
     - Checks honeypot (`website`), enforces DB rate limit (`12 / 15m` per IP via `rateLimits`), runs Turnstile check if `TURNSTILE_SECRET_KEY` is set *(NOTE: broken when enabled because form omits widget)*.
     - Validates phone (`@/lib/phone`), email, goal allowlist, consent, active package in `packages`, and slot validity.
     - Creates lead (`FP-YYMMDD-6HEX`) in `leads` with `paymentStatus: "pending"`, `status: "Pending Payment"`.
     - Calls Razorpay Orders API (`amount` in paise from DB package price, never client price) -> updates lead with `razorpayOrderId` -> returns `{ leadId, orderId, amount, currency, keyId }`.
   - **Frontend:** Dynamically loads `checkout.razorpay.com/v1/checkout.js` and opens Razorpay modal.
   - **Payment Handler:** User completes Razorpay test/live checkout -> Razorpay handler fires `POST /api/demo-requests/verify` -> Backend verifies HMAC-SHA256 (`RAZORPAY_KEY_SECRET`, `timingSafeEqual`), atomically marks `paymentStatus: "paid"` and `status: "New Request"` in `leads`, sends customer receipt email + Sales team bell/email (`notifyPaymentConfirmed`) -> Frontend redirects to `/demo-request-success?id=${leadId}`.
   - **Webhook Backup:** Razorpay asynchronously calls `POST /api/webhooks/razorpay` (`payment.captured`/`order.paid`), idempotently running `markLeadPaid()` (`paymentStatus: { $ne: "paid" }` prevents duplicate alerts).
4. **Customer Digital Onboarding (`/onboarding/[token]`):**
   - Sales sends link `/onboarding/<rawToken>` -> Customer opens page -> `GET /api/onboarding/[token]` hashes token (SHA-256) and matches `leads.onboardingTokenHash`.
   - **Phone Gate:** Customer enters phone -> `POST /api/onboarding/[token]` (`{ action: "verify-phone", phone }`) compares last-10 / E.164 phone. Up to **5** wrong attempts allowed before `423 Locked` (`onboardingLockedAt`). Success sets signed HTTP-only cookie `kpwellora_ob_v` and reveals `CustomerOnboardingForm`.
   - **Aadhaar e-KYC Submit:** Customer uploads `.zip` (`<= 4MB`) + 4-digit `shareCode` + profile/emergency/consent fields -> `POST /api/onboarding/[token]` (`multipart/form-data`) -> Backend runs `verifyAndExtractAadhaarOffline()` (`extractXmlFromAadhaarZip`, XMLDSig if `FEATURES.aadhaarSignatureCheck`, 90-day freshness, `compareFormWithAadhaar` on name+DOB) -> builds HMAC-SHA256 `lookupKeyHash` (`MMDD + last4 + initials`) -> uploads ZIP & extracted `<Pht>` JPEG to Private Vercel Blob + `files` collection -> classifies match via `evaluateCustomerMatch()` -> updates/inserts `customers` and `leads` (`customerId`, `customerType`, `matchStatus`, `onboardingStatus: "complete"`), clears token (`$unset`), and shows completion UI.

**Edge Cases Handled / Gaps:**
- *Abandoned Checkout:* Lead stays `paymentStatus: "pending"` and hidden from `/sales/leads` (`VISIBLE` filter).
- *Turnstile Enabled:* Submission fails with `400` because `DemoRequestForm` lacks Turnstile UI.
- *Aadhaar Signature Flag Off:* Currently `FEATURES.aadhaarSignatureCheck === false`, so XML digital signatures are not cryptographically verified (`verification: "manual"`).

---

## 2. Role 2: Registered Customer (`user`)

### Journey: Registration -> Login -> Dashboard -> Onboarding / Profile / Settings -> Videos / Logout

1. **Account Creation (`/register`) & Login (`/login`):**
   - `/register` submits `{ name, email, password }` to `POST /api/register` -> server checks uniqueness + `password >= 8` (**UI says 6+!**) -> `bcryptjs` hash (cost 10) -> `users` (`role: "user"`). Then client auto-runs `signIn("credentials")` -> `/`.
   - Alternatively, Google OAuth on `/login` or `/register` auto-creates `users` with `role: "user"` in `src/auth.js` `callbacks.signIn`.
   - `/login` Credentials sign-in hits NextAuth (`/api/auth/[...nextauth]`), enforcing `15 / 15m` rate limit (`rateLimits`), reads `GET /api/auth/session`, and redirects (`user` -> `/`, `admin` -> `/admin/dashboard`, `trainer` -> `/trainer/dashboard`, `sales` -> `/sales/dashboard`; `gym-owner` wrongly goes to `/`).
2. **Customer Dashboard (`/user/dashboard`):**
   - Shows greeting, pending onboarding alert banner (`findPendingOnboardingLeadsForUser` matching `user.email`) linking to `/user/onboarding`, `"Start with a demo session"` CTA -> `/book-demo` (since `FEATURES.directBooking === false`), and `"Want to become a trainer?"` CTA -> `/become-trainer`.
3. **Authenticated Onboarding (`/user/onboarding`):**
   - `GET /api/user/onboarding` loads pending leads for `user.email`. Customer fills `CustomerOnboardingForm` -> `POST /api/user/onboarding` -> **(Bug)** returns raw `result.customer` including `lookupKeyHash`, `dob`, `aadhaarLast4`. Switching multiple leads via `<select>` fails to reset form state (missing `key`).
4. **Profile & Settings (`/user/profile`, `/user/settings`):**
   - `/user/profile` calls `PATCH /api/user/profile` -> updates `users.{name, phone, profileImage, bio, location}`.
   - `/user/settings` calls `GET/PATCH/PUT /api/user/settings` -> saves `users.settings` notifications and updates `bcrypt` password (cost 12).
5. **Videos & Training (`/user/videos`, `/user/videos/[videoId]`, `/user/training`):**
   - `/user/videos` calls `GET /api/user/videos`, which checks `bookings` (`type: "session"`, `confirmed`/`completed`) — returning empty for demo-pipeline customers.
   - **Critical Bugs:** Navigating directly to `/user/videos/[videoId]` bypasses ownership checks (`getVideoAccess()` is stubbed `hasAccess: true`); navigating to `/user/training` leaks **every customer's enrollment in MongoDB** (`getEnrollmentsByUserId` ignores `userId`) and crashes on missing `formatDate` if rendered with rows!
6. **Logout:** Mobile sidebar or Desktop Navbar dropdown calls `signOut({ callbackUrl: "/" })` (Note: desktop `/user` sidebar itself lacks a logout button, forcing reliance on top Navbar).

---

## 3. Role 3: Sales Representative (`sales`)

### Journey: Dashboard -> Lead Inspection -> Onboarding -> Demo or Main Trial -> Sessions

1. **Login & Dashboard (`/sales/dashboard`):**
   - `requireSales()` verifies `"sales"` or `"admin"`. Dashboard displays `getLeadStats()`, `getDemoBookingStats()`, and latest 8 leads with quick-filter links.
2. **Lead Management (`/sales/leads` & `/sales/leads/[id]`):**
   - Filter by status (`New Request`, `Availability Check`, `Demo Pending`, `Intro Scheduled`, `Package Active`, `Refund Review`, etc.) or `Follow-ups due` (`isDue`).
   - Inside `/sales/leads/[id]`, `LeadActions` supports Assign to Me, Manual Status change (blocks `SYSTEM_LEAD_STATUSES`), Follow-up date, and Append Call Note (`PATCH /api/sales/leads/[id]`).
3. **Customer Onboarding Panel (`OnboardingPanel.jsx`):**
   - Click `"Generate onboarding link"` -> `POST /api/sales/leads/[id]/onboarding` -> returns 7-day URL + prefilled WhatsApp message.
   - Or Sales completes KYC on customer's behalf via embedded `CustomerOnboardingForm` -> `POST /api/sales/leads/[id]/onboarding/fill`.
4. **Flow A — Demo Package (`packageType === "demo"`):**
   - `CreateDemoBooking.jsx` fetches `GET /api/trainers/public`, shows trainer dropdown + customer's future preferred slots dropdown (`getSelectableSlotsForLead`). If none remain, `SlotPicker` posts an agreed fallback slot (`POST /api/sales/leads/[id]/slots`, cap 8).
   - Submit -> `POST /api/sales/demo-bookings` -> inserts `DB-YYMMDD-6HEX` into `demoBookings` (`Waiting for Trainer`), syncs lead via `pipelineSync.js` (`Demo Pending`), sends customer + trainer notifications.
   - *(UI bug: `CreateDemoBooking` fails to reset `setBusy(false)` upon closing after success).*
5. **Flow B — Main Package (`packageType === "main"`):**
   - Gate: `createEnrollmentForLead()` rejects (`ONBOARDING_REQUIRED`) until `onboardingStatus === "complete"` and `matchStatus !== "possible"`. `customerType` (`"new"` vs `"returning"`) is locked by onboarding verification.
   - **New customer (`startMode: "trial"`):** Sales schedules intro session (`POST /api/sales/enrollments/[id]/sessions`) -> `demoBookings` (`kind: "intro"`, trainer slot dropdown enforced) + `enrollments` (`attemptNumber: 1`) + lead (`Intro Scheduled`). Once trainer marks `"Completed"`, Sales opens feedback (`PATCH /api/sales/enrollments/[id]` `{ action: "feedback", outcome: "approved" | "rejected" }`):
     - `approved` -> `enrollments.status = "Active"`, `leads.status = "Package Active"`, notifies trainer ("New client") & customer.
     - `rejected` (attempt 1 or 2) -> `leads.status = "Trainer Change"`; Sales assigns another non-rejected trainer.
     - 3rd rejection -> `enrollments.status = "Refund Review"`, `leads.status = "Refund Review"`, notifies Admin via bell + email.
   - **Returning customer (`startMode: "direct"`):** Starts `"Active"` directly; Sales fixes the active trainer on first session (`POST /api/sales/enrollments/[id]/sessions`, `kind: "package-session"`, free date/time).
6. **Reschedule Approval (`/sales/demo-bookings`):**
   - When a trainer proposes another slot (`status: "Rescheduled"`), Sales confirms with the customer offline, ticks confirmation checkbox, and approves via `PATCH /api/sales/demo-bookings/[id]` (`{ action: "approve-reschedule", customerConfirmed: true }`), updating booking to `"Confirmed"` (checked against unique trainer slot index).

---

## 4. Role 4: Trainer (`trainer`)

### Journey: Public Application -> Email Verify -> Invite -> Onboarding -> Sessions -> Earnings & Leaderboard

1. **Recruitment (`/become-trainer` -> `/become-trainer/verify` -> `/set-password`):**
   - Applicant fills form + uploads PDF resume & up to 5 certificates -> `POST /api/trainer-application` (RL `5/15m`, optional Turnstile, private blob uploads) -> `trainerApplications` (`TA-...`, stage `applied`) + 48h verification email.
   - Applicant clicks email link `/become-trainer/verify?token=...` -> `GET /api/trainer-application/verify` -> stage advances (`email_verified`), Admin receives bell + email.
   - After Admin shortlists, interviews, passes, and invites (`POST /api/admin/applications/[id]/invite`), applicant uses 72h link `/set-password?token=...` -> `POST /api/auth/set-password` -> sets bcrypt password, provisions `trainerProfiles` (`onboardingStage: "onboarding"`), redirects to `/login`.
2. **Compliance Onboarding (`/trainer/onboarding` — hidden in sidebar when `trainerVerification: false`):**
   - Trainer uploads Aadhaar ZIP (`POST .../aadhaar` — note: uploads private blobs *before* validating XML), live selfie (`POST .../selfie`), certificates (`POST .../certificates`), checks consent + submits (`POST .../submit`), and uploads police verification within 30 days (`POST .../police`).
3. **Profile & Listing (`/trainer/profile`):**
   - Trainer edits profile (`ProfileEditForm` -> `PATCH /api/trainer/profile`) and clicks `"Go Live"` (`POST /api/trainer/profile/toggle-listing`).
   - **Blocking Bug:** Both `toggle-listing` (`REQUIRED_FIELDS`) and `isTrainerProfileComplete` require `price > 0`, which is missing from `ProfileEditForm` and stripped/ignored by `PATCH /api/trainer/profile`!
4. **Session Operations (`/trainer/sessions` & `DemoBookingActions.jsx`):**
   - Booking arrives (`Waiting for Trainer`) -> Trainer clicks `Accept` (`Confirmed`), `Decline` (`Declined by Trainer` -> frees trial attempt & reverts lead to `Availability Check`), or `Reschedule` (for `demo`/`intro`, restricted to customer's *other* preferred slots!).
   - **Critical Bug:** Once trainer proposes a reschedule (`status: "Rescheduled"`), `/trainer/sessions?tab=needs_response` queries `"Reschedule Requested"` instead of `"Rescheduled"`, so rescheduled sessions disappear from the `Needs Response` view.
   - After session start time passes (`canMarkSessionOutcome`), Trainer marks `"Completed"` or `"No Show"` -> `syncAfterBookingChange` updates enrollment (`sessionsUsed`), lead status, notifications, and triggers `createSessionPayoutIfEligible()` (`payouts`).
5. **Schedule, Videos, Earnings, Leaderboard:**
   - `/trainer/schedule`: Saves 7-day hours (`PATCH /api/trainer/schedule`), surfaced as non-blocking warning in Sales booking forms (`checkTrainerScheduleWarning`).
   - `/trainer/videos`: **Broken** — `VideosManager.jsx` is orphaned and unmounted; trainers cannot upload, set demo, or delete videos from UI.
   - `/trainer/earnings`: Calls `GET /api/trainer/earnings` (`payouts`); note percent-based `calculatePayout` returns `₹0` for package/intro sessions (`booking.amount = 0`).
   - `/trainer/leaderboard`: Calls `GET /api/trainer/leaderboard?period=week|month|all` (`2 pts` package, `1 pt` demo/intro).

---

## 5. Role 5: Admin (`admin`)

### Journey: User/Package Setup -> Recruitment/Compliance -> Customer Resolution -> Refunds & Payouts

1. **System & Team Setup (`/admin/users`, `/admin/packages`, `/admin/settings`):**
   - Create `sales`/`trainer`/`admin`/`gym-owner` logins (`POST /api/admin/users`) or update roles (`PATCH /api/admin/users/[id]`, blocks self-demotion).
   - Create/edit packages (`POST/PATCH /api/admin/packages`, `POST /api/admin/upload`) with cache revalidation (`revalidatePath`).
2. **Trainer Pipeline & Compliance (`/admin/applications`, `/admin/trainers/[userId]`, `/admin/listing-requests`, `/admin/videos`):**
   - Review applications (`shortlist` -> `schedule_interview` -> `save_notes` -> `pass` -> `invite` / `reject`).
   - Verify trainer Aadhaar, selfie (6-month expiry), police clearance (6-month expiry), issue/remove strikes, suspend/reinstate (`PATCH .../verification`, `POST/DELETE .../strikes`).
   - Approve/reject listing requests (`PATCH /api/admin/listing-requests/[userId]`) and trainer videos (`PATCH /api/admin/videos/[id]`).
3. **Customer Identity Desk (`/admin/customers`, `/admin/customers/[id]`):**
   - Lookup customers via exact HMAC (`dob + aadhaarLast4 + name` -> `POST /api/admin/customers/lookup`, logged in `auditLogs`).
   - Resolve `possible` duplicate collisions (`confirm` or `unlink` via `POST /api/admin/customers/matches/[id]`) and override frozen lookup keys or un-enrolled lead types (`PATCH /api/admin/customers/[id]`).
4. **Finance, Refunds & Payouts (`/admin/payments`, `/admin/refunds`, `/admin/payouts`):**
   - Inspect revenue cards (`getRevenueSummary()`).
   - On `/admin/refunds`, process Razorpay refund (`POST /api/admin/refunds/[id]` `{ action: "refund", amount, note }`) using two-phase `"Processing"` lock (`receipt: enrollmentId`) -> updates enrollment & lead `"Refunded"`, sends email + bell; OR `"Reopen Trial"` (`extraAttempts: 1..3`) returning enrollment to `"Trial"`.
   - On `/admin/payouts`, mark due session payouts as `paid` or `void` (`PATCH /api/admin/payouts/[id]`).

---

## 6. Role 6: Gym Owner (`gym-owner` — `FEATURES.gyms === false`)

1. **Assignment:** Admin creates gym (`POST /api/admin/gyms`) and assigns owner by email (`POST /api/admin/gyms/[id]/assign-owner`), promoting user to `"gym-owner"`.
2. **Portal (`/gym-owner/dashboard`, `/gym-owner/profile`, `/gym-owner/trainers`, `/gym-owner/settings`):**
   - All 4 pages remain directly accessible despite `FEATURES.gyms: false`, display `"FITPRO"` branding, lack `NotificationBell`/`loading.js`, and `/login` fails to redirect `gym-owner` to `/gym-owner/dashboard`.
   - Updating gym profile (`PATCH /api/gym-owner/profile`) succeeds in DB but `GymProfileSection` omits `router.refresh()`, leaving stale UI until manual reload.
   - Approving/rejecting trainer affiliation requests (`PATCH /api/gym-owner/trainers/[userId]`) updates `trainerProfiles.gymStatus`.
