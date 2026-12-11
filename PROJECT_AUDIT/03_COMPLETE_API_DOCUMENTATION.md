# 03 — Complete API Documentation

This document catalogs every API endpoint implemented under `src/app/api/**` (**76 route files**) plus broken/missing caller contracts across `src/`.

> **Legend for Status:**
> - **Runtime Probed (Live)** — Directly invoked against `http://localhost:3005` during this audit (read-only / negative checks only; exact status reported).
> - **Code Verified / Untested Live** — Verified line-by-line in source code & models; live authenticated/mutating execution not run to avoid altering live data or external gateways.

---

## 1. Authentication, Registration & Onboarding APIs

| API Endpoint | Method | Purpose | Auth | Role / Ownership | Request Input | Response | DB Collections | Frontend Usage | Status |
|---|---|---|---|---|---|---|---|---|---|
| `/api/auth/[...nextauth]` | `GET, POST` | Auth.js session, Google OAuth, Credentials sign-in | Public / Session | Credentials rate-limited (`15 / 15m` IP+email) | `{ email, password }` or OAuth | Session JSON / Auth redirect | `users`, `rateLimits` | `SessionWrapper`, `/login`, `/register` | **Runtime Probed** (`GET /api/auth/session -> 200`) |
| `/api/register` | `POST` | Register standard customer (`user`) account | Public | Rate-limited (`8 / 15m` IP+email) | `{ name, email, password (>=8) }` | `201 { message }` / `400, 409, 429, 500` | `users`, `rateLimits` | `/register` (**mismatch**: client `minLength=6`) | **Runtime Probed** (`POST {} -> 400`) |
| `/api/auth/set-password` | `GET` | Validate trainer invite set-password token | Public | Rate-limited (`20 / 15m` IP+token) | Query `?token=...` | `200 { valid, email, name }` / `400, 429, 500` | `users`, `rateLimits` | `/set-password` | **Runtime Probed** (`GET ?token= -> 400`) |
| `/api/auth/set-password` | `POST` | Consume invite token, set password, move trainer stage | Public | Rate-limited (`10 / 15m` IP+token) | `{ token, password (>=8), confirmPassword? }` | `200 { ok, email }` / `400, 410, 429, 500` | `users`, `trainerProfiles`, `trainerApplications`, `auditLogs`, `rateLimits` | `/set-password` | Code Verified |
| `/api/onboarding/[token]` | `GET` | Check customer onboarding token state & prefill | Public | Flag `customerOnboarding`; RL `30 / 15m`; cookie check | Param `token` | `200 { valid, phoneVerified, packageName, prefill }` / `404, 429` | `leads`, `rateLimits` | `/onboarding/[token]` | **Runtime Probed** (`GET fake -> 404`) |
| `/api/onboarding/[token]` | `POST` | Verify phone (`5`-attempt lockout) or submit Aadhaar KYC | Public | Token + phone cookie (`kpwellora_ob_v`); RL `20 / 15m` | JSON `{ action: "verify-phone", phone }` OR `FormData` (`aadhaarFile`, `shareCode`, profile fields) | `200 { ok, prefill? }` / `400, 404, 409, 410, 423, 429, 500` | `leads`, `customers`, `files`, `enrollments`, `auditLogs`, `rateLimits` | `/onboarding/[token]`, `CustomerOnboardingForm` | Code Verified |
| `/api/user/onboarding` | `GET` | List logged-in user's pending onboarding leads | Yes | `role === "user"`, `customerOnboarding` flag | None | `200 { pendingLeads, customer }` (serialized) / `401, 403, 404` | `leads`, `customers` | `/user/onboarding` | **Runtime Probed** (unauth -> `401`) |
| `/api/user/onboarding` | `POST` | Submit Aadhaar KYC from customer account | Yes | `role === "user"` + `lead.email === user.email` | `FormData` (`leadId`, `aadhaarFile`, `shareCode`, profile fields) | `200 { ok, matchStatus, isPossibleMatch, customer }` (**BUG: raw unserialized `customer`!**) | `leads`, `customers`, `files`, `enrollments`, `auditLogs` | `/user/onboarding`, `CustomerOnboardingForm` | Code Verified (**PII Leak Bug**) |

---

## 2. Public Storefront & Lead / Payment APIs

| API Endpoint | Method | Purpose | Auth | Role / Ownership | Request Input | Response | DB Collections | Frontend Usage | Status |
|---|---|---|---|---|---|---|---|---|---|
| `/api/demo-requests` | `POST` | Create unpaid lead + Razorpay order | Public | Honeypot `website`; RL `12 / 15m`; Turnstile if secret set | `{ name, email, phone, phoneCountry, address, goal, packageSlug, slots[1..3], consent }` | `201 { leadId, orderId, amount, currency, keyId }` / `400, 429, 500` | `packages`, `leads`, `rateLimits` | `/book-demo` (`DemoRequestForm`) (**Bug**: no Turnstile widget on form) | **Runtime Probed** (`POST {} -> 400`) |
| `/api/demo-requests/verify` | `POST` | Verify Razorpay payment HMAC & reveal lead to sales | Public | HMAC-SHA256 `RAZORPAY_KEY_SECRET` | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` | `200 { ok: true }` / `400, 500, 503` | `leads`, `notifications` | `/book-demo` (`DemoRequestForm`) | **Runtime Probed** (`POST {} -> 400`) |
| `/api/webhooks/razorpay` | `POST` | Server-to-server backup payment confirmation | Webhook | HMAC-SHA256 `x-razorpay-signature` (`RAZORPAY_WEBHOOK_SECRET`) | Razorpay `payment.captured` / `order.paid` JSON | `200 { ok: true }` / `400, 500, 503` | `leads`, `notifications` | External Razorpay Webhook | **Runtime Probed** (`POST {} -> 400 Bad signature`) |
| `/api/trainers/public` | `GET` | List listed (and eligible if verified) public trainers | Public | None | None | `200 { trainers }` (**BUG: leaks `email` & `phone`**) | `trainerProfiles`, `gyms` | `/trainers`, `CreateDemoBooking` | **Runtime Probed** (`200`, confirmed `email`/`phone` leak) |
| `/api/videos/public` | `GET` | List approved public training videos | Public | None | None | `200 { videos }` | `trainerVideos` | `/videos` | **Runtime Probed** (`200 count=5`) |
| `/api/gyms/public` | `GET` | List gym names & locations | Public | **Missing `FEATURES.gyms` check** | None | `200 { gyms: [{ _id, name, location }] }` | `gyms` | `/trainer/profile` (`ProfileEditForm`) | **Runtime Probed** (`200 count=2` despite flag off) |
| `/api/trainers/[id]/availability` | `GET` | Legacy trainer slot availability | Public | **Missing `directBooking` check** | Param `id`, query `?date=YYYY-MM-DD` | `200 { date, day, available, slots }` / `400, 500` | `trainerProfiles`, `bookings` (ignores `demoBookings`) | Unused `BookingModal.jsx` | **Runtime Probed** (`200`) |
| `/api/trainer-application` | `POST` | Submit public trainer recruitment application | Public | Honeypot `website`; RL `5 / 15m`; Turnstile | `FormData` (`name, email, phone, gender, city, specialization, experience, bio, consent, resume, certificates[]`) | `201 { ok, applicationId, email, message }` / `400, 409, 429, 500, 503` | `trainerApplications`, `files`, `auditLogs`, `notifications`, `rateLimits` | `/become-trainer` | Code Verified |
| `/api/trainer-application/verify` | `GET` | Verify applicant email link & notify admin | Public | RL `20 / 15m` IP+token | Query `?token=...` | `200 { ok, applicationId, name, email }` / `400, 404, 410, 429, 500` | `trainerApplications`, `notifications`, `rateLimits` | `/become-trainer/verify` | **Runtime Probed** (no token -> `400`) |

---

## 3. Shared Authenticated User, File, Notification & Direct-Booking APIs

| API Endpoint | Method | Purpose | Auth | Role / Ownership | Request Input | Response | DB Collections | Frontend Usage | Status |
|---|---|---|---|---|---|---|---|---|---|
| `/api/user/profile` | `GET, PATCH` | Read/update own `users` profile fields | Yes | `session.user.id` | `PATCH { name, phone, profileImage, bio, location }` | `200 { user }` / `400, 401, 404, 500` | `users` | `PATCH`: `/user/profile`; `GET`: **Orphan** | **Runtime Probed** (unauth -> `401`) |
| `/api/user/settings` | `GET, PATCH, PUT` | Read/save notification prefs & change password | Yes | `session.user.id` (no RL on `PUT`) | `PATCH` boolean toggles; `PUT { currentPassword, newPassword (>=6), confirmPassword }` | `200 { settings \| message }` / `400, 401, 404, 500` | `users` | `SettingsClient` (all 5 roles) | **Runtime Probed** (unauth -> `401`) |
| `/api/user/videos` | `GET` | List trainer videos unlocked by confirmed direct session bookings | Yes | `role === "user"` | None | `200 { videos }` / `401` | `bookings`, `trainerVideos` | `/user/videos` | **Runtime Probed** (unauth -> `401`) |
| `/api/files/[id]` | `GET` | Stream private Vercel Blob file safely | Yes | `admin` (audited), file owner trainer/user, or linked `customer` (`sales`/`gym-owner` -> `403`) | Param `id` (`fileId`) | `200` binary stream (`no-store`) / `401, 403, 404, 500` | `files`, `customers`, `auditLogs`, Private Blob | `/admin/applications/[id]`, `/admin/customers/[id]`, `/admin/trainers/[userId]` | **Runtime Probed** (unauth -> `401`) |
| `/api/notifications` | `GET, DELETE` | Fetch inbox items/unread count or delete/hide alert | Yes | Scoped to `user.id` or team `role` (`sales`/`admin`) | `GET ?count=1`; `DELETE ?all=1 \| ?id=...` | `200 { unread \| items, unread \| ok }` / `401, 404, 500` | `notifications` | `NotificationBell` | **Runtime Probed** (unauth -> `401`) |
| `/api/notifications/read` | `POST` | Mark one or all notifications read | Yes | Audience-scoped | `{ id }` or `{ all: true }` | `200 { ok }` / `400, 401, 500` | `notifications` | `NotificationBell` | Code Verified |
| `/api/bookings` | `GET, POST, PATCH` | Legacy direct booking API | Yes | `directBooking` flag (`404`); `POST` user; `PATCH` trainer/admin (**broken admin scope**) | `POST { trainerId, type, date, time }`; `PATCH { bookingId, status }` | `200/201` / `400, 401, 403, 404, 500` | `bookings`, `trainerProfiles` | Unused `BookingModal` (`GET`/`PATCH` **Orphan**) | **Runtime Probed** (`404 Not available`) |
| `/api/bookings/[id]` | `PATCH` | Legacy trainer booking status update | Yes | `directBooking` (`404`); `trainer`/`admin` (**broken admin + unchecked `ObjectId`**) | Param `id`, `{ status }` | `200 { booking }` / `400, 401, 404` | `bookings` | `/trainer/bookings` (`BookingsList`) | Code Verified |
| `/api/reviews` | `POST` | Post trainer rating for completed direct booking | Yes | `directBooking` (`404`); booking owner | `{ bookingId, rating (1-5), comment }` (weak number/length checks) | `201 { review }` / `400, 401, 404, 409, 500` | `bookings`, `reviews` | `/user/bookings` (`ReviewModal`) | **Runtime Probed** (`404 Not available`) |

---

## 4. Sales APIs (`/api/sales/*` — 10 Endpoints)

| API Endpoint | Method | Purpose | Auth | Role / Ownership | Request Input | Response | DB Collections | Frontend Usage | Status |
|---|---|---|---|---|---|---|---|---|---|
| `/api/sales/leads/[id]` | `PATCH` | Assign lead, set follow-up, add note, update safe statuses | Yes | `sales` / `admin` | `{ action: "status" \| "note" \| "followUp" \| "assign", ... }` | `200 { lead }` / `400, 401, 404, 500` | `leads` | `LeadActions` | Code Verified |
| `/api/sales/leads/[id]/slots` | `POST` | Add agreed customer fallback preferred slot (cap 8) | Yes | `sales` / `admin` | `{ date, time }` | `200 { ok: true }` / `400, 401, 404, 409, 500` | `leads` | `SlotPicker` | Code Verified |
| `/api/sales/leads/[id]/onboarding` | `POST` | Generate/regenerate 7-day onboarding link + WhatsApp URL | Yes | `sales` / `admin` + `customerOnboarding` | None | `200 { url, whatsappUrl, expiresAt, onboardingStatus }` / `401, 403, 404, 500` | `leads`, `notifications` | `OnboardingPanel` | Code Verified |
| `/api/sales/leads/[id]/onboarding/fill` | `POST` | Submit Aadhaar KYC on customer's behalf | Yes | `sales` / `admin` + `customerOnboarding` | `FormData` (`aadhaarFile`, `shareCode`, profile fields) | `200 { ok, matchStatus, isPossibleMatch, customer }` (serialized) / `400, 401, 403, 404, 500` | `leads`, `customers`, `files`, `enrollments`, `auditLogs` | `OnboardingPanel` | Code Verified |
| `/api/sales/leads/[id]/enrollment` | `POST` | Create main-package enrollment (Trial or Direct) | Yes | `sales` / `admin` | `{ customerType?, trainerId? }` | `200 { enrollment, created, warning }` / `400, 401, 404, 409, 500` | `leads`, `enrollments`, `customers`, `trainerProfiles` | `EnrollmentPanel` | Code Verified |
| `/api/sales/enrollments/[id]` | `GET` | Fetch enrollment by ID | Yes | `sales` / `admin` | Param `id` (`enrollmentId`) | `200 { enrollment }` / `401, 404` | `enrollments` | **Orphan** (SSR loads directly) | **Runtime Probed** (unauth -> `401`) |
| `/api/sales/enrollments/[id]` | `PATCH` | Record intro verdict (`approved`/`rejected`) or open Refund Review | Yes | `sales` / `admin` | `{ action: "feedback" \| "refund-review", bookingId?, outcome?, reason? }` | `200` enrollment result / `400, 401, 404, 409, 500` | `demoBookings`, `enrollments`, `leads`, `notifications` | `EnrollmentPanel` | Code Verified |
| `/api/sales/enrollments/[id]/sessions` | `POST` | Schedule trial `"intro"` or active `"package-session"` | Yes | `sales` / `admin` | `{ trainerId, date, time, notes? }` | `200` booking+enrollment / `400, 401, 404, 409, 500` | `enrollments`, `demoBookings`, `trainerProfiles`, `leads`, `notifications` | `EnrollmentPanel` | Code Verified |
| `/api/sales/demo-bookings` | `GET, POST` | List or create `"demo"` booking (slot/trainer/clash enforced) | Yes | `sales` / `admin` | `POST { leadId, trainerId, date, time, status?, notes? }` | `200 { bookings }` or `{ ...result, warning }` / `400, 401, 404, 409, 500` | `leads`, `demoBookings`, `trainerProfiles`, `pipelineSync` | `POST`: `CreateDemoBooking`; `GET`: **Orphan** | **Runtime Probed** (unauth GET & POST -> `401`) |
| `/api/sales/demo-bookings/[id]` | `PATCH` | Approve trainer reschedule or set Completed/No Show/Cancel | Yes | `sales` / `admin` (403 on wrong role) | `{ action: "approve-reschedule" \| "status", customerConfirmed?, proposedDate?, proposedTime?, status? }` | `200 { booking, warning }` / `400, 401, 403, 404, 409, 500` | `demoBookings`, `leads`, `enrollments`, `payouts`, `notifications` | `BookingStatusActions`, `SalesRescheduleActions` | Code Verified |

---

## 5. Trainer APIs (`/api/trainer/*` — 16 Route Files)

| API Endpoint | Method | Purpose | Auth | Role / Ownership | Request Input | Response | DB Collections | Frontend Usage | Status |
|---|---|---|---|---|---|---|---|---|---|
| `/api/trainer/demo-bookings` | `GET` | List trainer's `demoBookings` | Yes | `trainer` / `admin` (own `trainerId`) | None | `200 { bookings }` / `401` | `demoBookings` | **Orphan** (SSR loads directly) | **Runtime Probed** (unauth -> `401`) |
| `/api/trainer/demo-bookings/[id]` | `PATCH` | Accept, decline, reschedule, complete, or mark no-show | Yes | `trainer` (owner) or `admin` | `{ action: "accept" \| "decline" \| "reschedule" \| "complete" \| "no-show", date?, time? }` | `200 { booking, warning }` / `400, 401, 403, 404, 409, 500` | `demoBookings`, `leads`, `enrollments`, `payouts`, `notifications` | `DemoBookingActions` | **Runtime Probed** (unauth -> `401`) |
| `/api/trainer/earnings` | `GET` | List trainer's payouts (`due`, `paid`, `void`) | Yes | **`role === "trainer"` only** (**rejects `admin`**; page allows `admin`) | None | `200 { payouts }` / `401` | `payouts` | `src/components/trainer/EarningsClient` (unused app-dir `EarningsClient` expects `earnings`) | **Runtime Probed** (unauth -> `401`) |
| `/api/trainer/leaderboard` | `GET` | Ranked trainers (`week` / `month` / `all`) + `myRank` | Yes | `trainer` / `admin` | Query `?period=week\|month\|all` | `200 { leaderboard, myRank }` / `401, 500` | `users`, `demoBookings` | `LeaderboardClient` | **Runtime Probed** (unauth -> `401`) |
| `/api/trainer/profile` | `GET, PATCH` | Read/update trainer profile (**omits `price`**!) | Yes | `trainer` / `admin` (own `userId`) | `PATCH` bio, location, specialization, phone, etc. | `200 { profile }` / `400, 401, 500` | `trainerProfiles` | `PATCH`: `ProfileEditForm`; `GET`: **Orphan** | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/trainer/profile/toggle-listing` | `POST` | Request listing / go live / unlist (**requires `price`**!) | Yes | `trainer` / `admin` (own `userId`) | `{ listed: boolean }` | `200 { profile, requiresReview? }` / `400, 401, 409` | `trainerProfiles`, `auditLogs`, `notifications` | `ProfileView` | Code Verified (**Deadlock with missing `price`**) |
| `/api/trainer/profile/reapply-gym` | `POST` | Reapply after gym affiliation rejection | Yes | `trainer` / `admin` (own `userId`) | None | `200 { profile }` / `401, 404` | `trainerProfiles` | `ProfileView` | Code Verified |
| `/api/trainer/schedule` | `GET, PATCH` | Read/update 7-day weekly hours (`monday..sunday`) | Yes | `trainer` / `admin` (403 on other roles) | `PATCH { schedule }` | `200 { schedule }` / `400, 401, 403, 500` | `trainerProfiles` | `ScheduleClient` | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/trainer/onboarding/aadhaar` | `POST` | Upload & extract trainer Aadhaar ZIP | Yes | **`trainer` only** (page allows `admin`) | `FormData` (`zip`, `shareCode`, `fullName`, `dob?`) | `200 { ok, profile }` / `400, 401, 403, 500, 503` | `trainerProfiles`, `files`, `auditLogs` | `TrainerOnboardingClient` | Code Verified |
| `/api/trainer/onboarding/selfie` | `POST` | Upload trainer live selfie (6-month validity) | Yes | **`trainer` only** | `FormData` (`selfie`) | `200 { ok, profile }` / `400, 401, 403, 500, 503` | `trainerProfiles`, `files`, `auditLogs` | `TrainerOnboardingClient` | Code Verified |
| `/api/trainer/onboarding/certificates` | `POST` | Upload 1–5 training certificates | Yes | **`trainer` only** | `FormData` (`certificates[]`) | `200 { ok, profile }` / `400, 401, 403, 500, 503` | `trainerProfiles`, `files`, `auditLogs` | `TrainerOnboardingClient` | Code Verified |
| `/api/trainer/onboarding/police` | `POST` | Upload police verification certificate | Yes | **`trainer` only** | `FormData` (`police`) | `200 { ok, profile }` / `400, 401, 403, 500, 503` | `trainerProfiles`, `files`, `auditLogs`, `notifications` | `TrainerOnboardingClient` | Code Verified |
| `/api/trainer/onboarding/submit` | `POST` | Submit completed onboarding for admin review | Yes | **`trainer` only** | `{ consentAccepted }` | `200 { ok, profile }` / `400, 401, 403, 404, 500` | `trainerProfiles`, `auditLogs`, `notifications` | `TrainerOnboardingClient` | **Runtime Probed** (unauth -> `401`) |
| `/api/trainer/videos` & `/api/trainer/video` *(dup)* | `GET, POST` | List or register trainer video URL (`https://`) | Yes | `trainer` / `admin` (own `trainerId`) | `POST { title, description, videoUrl, thumbnail, isDemo }` | `200/201 { videos \| video }` / `400, 401` | `trainerVideos` | **Orphaned UI**: `VideosManager` is not rendered; `/video` is duplicate | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/trainer/videos/[id]` & `/api/trainer/video/[id]` *(dup)* | `PATCH, DELETE` | Set video as demo (`setDemo`) or delete | Yes | `trainer` / `admin` (filtered by `trainerId: user.id`) | `PATCH { action: "setDemo" }` | `200 { video \| success }` / `400, 401, 404` | `trainerVideos` | **Orphaned UI** (`VideosManager`) | Code Verified |
| `/api/trainer/videos/upload` | `POST` | Upload raw binary video to public Vercel Blob | Yes | `trainer` / `admin` | Query `?filename=...`, raw `request.body` (**no MIME/size validation!**) | `200` Blob JSON / `400, 401, 500` | Public Vercel Blob | **Orphaned UI** (`VideosManager`) | **Runtime Probed** (unauth -> `401`) |

---

## 6. Gym Owner, Admin & Cron APIs (24 Route Files)

| API Endpoint | Method | Purpose | Auth | Role / Ownership | Request Input | Response | DB Collections | Frontend Usage | Status |
|---|---|---|---|---|---|---|---|---|---|
| `/api/gym-owner/profile` | `PATCH` | Update owned gym metadata | Yes | `gym-owner` / `admin` (by `ownerId`) | `{ location, address, description, image, phone, amenities }` | `200 { success, gym }` / `401, 404` | `gyms` | `GymProfileEditor` | Code Verified |
| `/api/gym-owner/trainers` | `GET` | List pending & approved trainers for owned gym | Yes | `gym-owner` / `admin` | None | `200 { pending, approved }` / `401` | `gyms`, `trainerProfiles` | **Orphan** | **Runtime Probed** (unauth -> `401`) |
| `/api/gym-owner/trainers/[userId]` | `PATCH` | Approve/reject trainer gym affiliation | Yes | `gym-owner` / `admin` (owned `gymId`) | `{ decision: "approved" \| "rejected" }` | `200 { profile }` / `400, 401, 404` | `gyms`, `trainerProfiles` | `TrainerRequestsList` | Code Verified |
| `/api/admin/applications/[id]` | `GET, PATCH` | View or advance recruitment application pipeline | Yes | `admin` | `PATCH { action, ... }` | `200 { application }` / `400, 401, 403, 404, 409, 500` | `trainerApplications`, `auditLogs` | `PATCH`: `ApplicationActions`; `GET`: **Orphan** | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/admin/applications/[id]/invite` | `POST` | Generate 72h set-password invite & provision trainer profile | Yes | `admin` | `{ confirmUpgrade? }` | `200 { inviteUrl, ... }` / `400, 401, 403, 404, 409, 500` | `trainerApplications`, `users`, `trainerProfiles`, `files`, `auditLogs` | `ApplicationActions` | Code Verified |
| `/api/admin/customers/lookup` | `POST` | Exact HMAC-SHA256 customer lookup (`dob+last4+name`) | Yes | `admin` + `customerOnboarding` | `{ dob, aadhaarLast4, name }` | `200 { matches }` / `400, 401, 403, 404, 500` | `customers`, `auditLogs` | `CustomerLookupAndMatches` | Code Verified |
| `/api/admin/customers/matches` | `GET` | List unresolved possible duplicate customer matches | Yes | `admin` + `customerOnboarding` | None | `200 { matches }` / `401, 403, 404` | `leads`, `customers`, `enrollments` | **Orphan** | **Runtime Probed** (unauth -> `401`) |
| `/api/admin/customers/matches/[id]` | `POST` | Resolve collision (`confirm` link or `unlink`) | Yes | `admin` + `customerOnboarding` | `{ action: "confirm" \| "unlink", customerId? }` | `200 { ok, ... }` / `400, 401, 403, 404, 500` | `customers`, `leads`, `enrollments`, `files`, `auditLogs` | `CustomerLookupAndMatches` | Code Verified |
| `/api/admin/customers/[id]` | `GET, PATCH` | View timeline or override frozen key / lead type | Yes | `admin` + `customerOnboarding` | `PATCH { action: "override-lookup-key" \| "override-lead-type", ... }` | `200` / `400, 401, 403, 404, 409, 500` | `customers`, `leads`, `enrollments`, `demoBookings`, `auditLogs` | `PATCH`: `CustomerOverrideActions`; `GET`: **Orphan** | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/admin/gyms` | `GET, POST` | List or create gym | Yes | `admin` | `POST { name, location, ... }` | `200/201` / `400, 401` | `gyms` | `POST`: `GymsManager`; `GET`: **Orphan** | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/admin/gyms/[id]` | `PATCH, DELETE` | Update or delete gym | Yes | `admin` | `PATCH` raw `body` (**unvalidated field injection!**) | `200` / `401, 404` (500 on `_id`) | `gyms` | `GymsManager` | **Runtime Probed** (unauth `PATCH -> 401`) |
| `/api/admin/gyms/[id]/assign-owner` | `POST` | Promote email to `gym-owner` & assign to gym | Yes | `admin` | `{ email }` (**promotes role before checking gym 404!**) | `200 { gym, owner }` / `400, 401, 404` | `users`, `gyms` | `GymsManager` | Code Verified (**Bug**) |
| `/api/admin/listing-requests/[userId]` | `PATCH` | Approve/reject trainer public listing request | Yes | `admin` | `{ decision, adminNote? }` | `200 { profile }` / `400, 401, 403, 404, 500` | `trainerProfiles`, `notifications` | `ListingRequestsTable` | Code Verified |
| `/api/admin/packages` | `POST` | Create demo or main training package | Yes | `admin` | Validated package fields (`https://` image) | `201 { slug }` / `400, 401, 409, 500` | `packages` | `PackageForm` | **Runtime Probed** (unauth `POST {} -> 401`) |
| `/api/admin/packages/[slug]` | `PATCH` | Update existing package | Yes | `admin` | Validated package fields | `200 { ok: true }` / `400, 401, 404, 500` | `packages` | `PackageForm` | Code Verified |
| `/api/admin/upload` | `POST` | Upload package image (JPG/PNG/WebP `<=4MB`) | Yes | `admin` | `FormData` (`file`) | `200 { url }` / `400, 401, 500` | Public Vercel Blob | `PackageForm` | Code Verified |
| `/api/admin/payouts` | `GET` | List all trainer payouts | Yes | `admin` | None | `200 { payouts }` / `401, 403` | `payouts` | **Orphan** | **Runtime Probed** (unauth -> `401`) |
| `/api/admin/payouts/[id]` | `PATCH` | Mark payout `paid` or `void` | Yes | `admin` | `{ action: "pay" \| "void", reason? }` | `200 { ok, payout }` / `400, 401, 403, 404` | `payouts`, `auditLogs` | `AdminPayoutsClient` | Code Verified |
| `/api/admin/refunds/[id]` | `POST` | Execute Razorpay refund or reopen trial | Yes | `admin` | `{ action: "refund" \| "reopen", ... }` | `200` / `400, 401, 404, 409, 500, 502` | `enrollments`, `leads`, `notifications`, Razorpay | `RefundActions` | **Runtime Probed** (unauth `POST {} -> 401`) |
| `/api/admin/trainers/[userId]/verification` | `GET, PATCH` | View compliance or verify identity/police/suspend/reinstate | Yes | `admin` | `PATCH { target, decision?, reason?, mismatch? }` | `200 { ok, profile }` / `400, 401, 403, 404, 500` | `trainerProfiles`, `auditLogs`, `notifications` | `PATCH`: `TrainerComplianceActions`; `GET`: **Orphan** | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/admin/trainers/[userId]/strikes` | `POST, DELETE, PATCH` | Issue strike or remove strike with audit note | Yes | `admin` | `POST { type, reason }`; `DELETE/PATCH { strikeId, note }` | `200 { ok, profile }` / `400, 401, 403, 404, 500` | `trainerProfiles`, `auditLogs`, `notifications` | `POST/DELETE`: `TrainerComplianceActions`; `PATCH`: **Orphan** | Code Verified |
| `/api/admin/users` | `GET, POST` | List users or create user/team login | Yes | `admin` | `POST { name, email, password (>=8), role }` | `200/201 { users \| user }` / `400, 401, 409, 500` | `users` | `POST`: `UsersTable`; `GET`: **Orphan** | **Runtime Probed** (unauth `GET -> 401`) |
| `/api/admin/users/[id]` | `PATCH` | Change a user's role (blocks self-change) | Yes | `admin` | `{ role }` | `200 { user }` / `400, 401, 404` | `users` | `UsersTable` | Code Verified |
| `/api/admin/videos` | `GET` | List all trainer videos | Yes | `admin` | None | `200 { videos }` / `401` | `trainerVideos` | **Orphan** | **Runtime Probed** (unauth -> `401`) |
| `/api/admin/videos/[id]` | `PATCH` | Approve or reject trainer video | Yes | `admin` | `{ decision: "approved" \| "rejected", adminNote? }` | `200 { video }` / `400, 401, 404` | `trainerVideos` | `TrainerVideoReview` | Code Verified |
| `/api/cron/trainer-compliance` | `GET` | Daily 30-day police reminders, expiry reminders & overdue strikes | Bearer | `CRON_SECRET` (`503` if unset) | `Authorization: Bearer <CRON_SECRET>` | `200 { ok, stats }` / `401, 500, 503` | `trainerProfiles`, `notifications`, `auditLogs` | `vercel.json` cron | **Runtime Probed** (`503 CRON_SECRET is not configured.`) |

---

## 7. Endpoint Health & Contract Mismatches Summary

- **Missing Backend Endpoint (404):** `GET /api/user/package-status` (referenced by unused `src/components/trainers/TrainersAccessPopup.jsx:14`) — live probe returned `404` HTML.
- **Duplicate Endpoints:** `/api/trainer/video` & `/api/trainer/video/[id]` duplicate `/api/trainer/videos` & `/api/trainer/videos/[id]`.
- **16 Orphan GET Handlers + 1 Orphan PATCH Alias:** Admin/Sales/Trainer/User/GymOwner SSR pages query MongoDB models directly rather than calling their `GET` API endpoints (`GET /api/admin/users`, `gyms`, `payouts`, `videos`, `applications/[id]`, `customers/[id]`, `customers/matches`, `trainers/[userId]/verification`, `GET /api/sales/demo-bookings`, `enrollments/[id]`, `GET /api/trainer/demo-bookings`, `profile`, `videos`, `GET /api/gym-owner/trainers`, `GET /api/user/profile`).
- **Role Contract Mismatches:** `/trainer/earnings` and `/trainer/onboarding` pages permit `admin`, whereas `GET /api/trainer/earnings` (`401`) and `/api/trainer/onboarding/*` (`403`) reject `admin`. Conversely, `/api/bookings/[id]` and `/api/trainer/videos/[id]` claim to allow `admin`, then scope DB queries by `trainerId: session.user.id`, blocking admins.
- **Response / Field Contract Mismatches:**
  - `POST /api/user/onboarding` leaks unserialized `customer` record (`lookupKeyHash`, `dob`, `aadhaarLast4`).
  - `GET /api/trainers/public` leaks `email` and `phone`.
  - `PATCH /api/trainer/profile` omits `price` required by `POST /api/trainer/profile/toggle-listing`.
  - Legacy `src/app/trainer/earnings/EarningsClient.jsx` reads `{ earnings }` instead of `{ payouts }`.
