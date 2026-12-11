# 02 — Complete Frontend Route Mapping

This document covers every route across the Public storefront, Customer (`/user`), Admin (`/admin`), Sales (`/sales`), Trainer (`/trainer`), and Gym Owner (`/gym-owner`) portals (**75 pages/routes** total).

---

## 1. Public & Authentication Routes (23 Routes)

| Route URL | File Path | Access / Flags | Components & Data Source | Key Actions & Navigation | Runtime / Inspection Notes |
|---|---|---|---|---|---|
| `/` | `src/app/page.js` | Public (`becomeTrainer`, `homeCategories`) | `Hero`, `Ourstory`, `DemoJourney`, `PackagesPreview` (`listPackages`), `HowItWorks` (YouTube iPhone mockup), `WhyChooseUs`, `Testimonials`, `BecomeTrainer`, `Categories`, `FinalCta` | Slide carousel, explore packages -> `/book-demo?package=...`, `/packages`, `/trainers?category=...`, `/become-trainer` | **HTTP 200**. Runtime desktop/mobile visual bugs: scrolled sticky navbar clips right CTA; `#how-it-works` iPhone overlaps cards; `WhyChooseUs` placeholder image/overlap; scroll `opacity:0` blank region; stray `.` in `FinalCta.jsx:10`; no `force-dynamic` breaks offline `next build`. |
| `/about` | `src/app/about/page.js` | Public | `AboutHero`, `OurStoryDetail`, `WhatWeDo` (YouTube `DDjHjKqrjok` laptop mockup), `ServicePromise`, `WhoItsFor`, `AboutFaqPreview`, `AboutFinalCta` | Explore FAQs -> `/faq`, Book demo -> `/book-demo`, `/packages` | **HTTP 200**. `AboutFinalCta.jsx:35` mixes `text-white bg-clip-text text-transparent` with no gradient; scrolled navbar clips at `1280px`; mobile Back-to-top overlaps CTA edge. |
| `/packages` | `src/app/packages/page.js` | Public | `PackagesView` -> `listPackages({ type: "demo" \| "main" })`, `PackageCard`, `PackageImage` | Links -> `/book-demo?package=${slug}` | **HTTP 200**. Uses invalid `text-wellnessLight` class (`packages/page.js`, `PackageCard.jsx`); low `"1 Session"` & mobile `"FIND YOUR FIT"` contrast. |
| `/bmi-calculator` | `src/app/bmi-calculator/page.js` | Public | `BmiCalculatorClient` | Toggle Metric/Imperial, adjust weight/height inputs & sliders, Reset, CTA -> `/book-demo` | **HTTP 200**. Works cleanly on Desktop & Mobile. |
| `/trainers` | `src/app/trainers/page.js` | Public (`publicTrainerDirectory` not checked on page) | Client `fetch('/api/trainers/public')` + static `src/data/trainers.js`, `TrainerCard` | Search, category filter (`?category=`), open `/trainers/${id}` | **HTTP 200**. Category `<select>` renders double arrows (`▼ ▼`); `sessionStorage` caches public PII; DB trainers show `"New trainer"` (`reviewCount` missing). |
| `/trainers/[id]` | `src/app/trainers/[id]/page.js` | Public (checks `checkTrainerSelectable` for DB IDs) | `getTrainerProfile`, `getTrainerRatingSummary`, `getGymById`, `getVideosByTrainer`, `TrainerVideoPreview`, `RateTrainerSection` | Book demo -> `/book-demo`, View all videos -> `/trainers/${id}/videos`, Chat -> WhatsApp/Contact | **HTTP 200** (`/trainers/1`). `TrainerVideoPreview` ignores `hasUnlocked`/`canPreviewAllVideos`. |
| `/trainers/[id]/videos` | `src/app/trainers/[id]/videos/page.jsx` | Public (DB trainers only; mock numeric IDs 404) | `getTrainerProfile`, `getVideosByTrainer`, `PackageImage` | Play video -> `/videos/${videoId}`, back -> `/trainers/${id}` | **Code inspected**. Returns `404` for numeric static trainer IDs (`1`–`6`). |
| `/videos` | `src/app/videos/page.js` | Public (`publicVideoLibrary` not checked on page) | Client `fetch('/api/videos/public')` + `src/data/videos.js`, `VideoCard` | Search, category filter, sort (`featured`/`rating`/`title`), open `/videos/${id}` | **HTTP 200**. Double arrows (`▼ ▼`) on both `<select>` controls; ignores `?trainer=` query param; poor mobile hero contrast. |
| `/videos/[id]` | `src/app/videos/[id]/page.js` | Public (static `1`–`6` or `getApprovedVideoById`) | `VideoPlayer.jsx`, `PackageImage` | Play YouTube iframe / `<video>`, back to trainer or `/videos` | **HTTP 200** (`/videos/1`). Static items `1`–`6` have no `videoUrl` (show `"Sample preview"` fallback). |
| `/gyms` | `src/app/gyms/page.js` | **Missing flag guard** (`FEATURES.gyms === false`) | `GymsList.jsx`, `getAllGyms()`, `trainerProfiles` aggregation | Search gyms, open `/gyms/${id}` | **HTTP 200** (should be 404 when `gyms: false`). Duplicate clear `× ×` icon on search input; mobile above-fold blank white until scroll. |
| `/gyms/[id]` | `src/app/gyms/[id]/page.js` | **Missing flag guard** (`FEATURES.gyms === false`) | `getGymById`, `getTrainersByGymId`, `TrainerCard` | View gym details, trainers, `tel:` link | **Code inspected**. Blank `lg:pt-20` top gap under relative navbar; trainers show `"New trainer"` without rating lookup. |
| `/book-demo` | `src/app/book-demo/page.js` | Public | `DemoRequestForm.jsx`, `PhoneInput`, `listPackages()` | Submit details + 3 slots -> `POST /api/demo-requests` -> Razorpay modal -> `POST /api/demo-requests/verify` -> `/demo-request-success` | **HTTP 200**. Never renders Cloudflare Turnstile widget (`turnstileToken` not sent even if secret key is enabled). |
| `/demo-request-success` | `src/app/demo-request-success/page.js` | Public | Server component reading `?id=` | Shows reference ID & 4 next steps -> `/` | **HTTP 200**. |
| `/become-trainer` | `src/app/become-trainer/page.js` | **Missing flag guard** (`FEATURES.becomeTrainer`) | Client form + optional Turnstile -> `POST /api/trainer-application` | Upload resume PDF + up to 5 certs, submit -> `/become-trainer/success` | **HTTP 200**. Native HTML `required` mixes inconsistently with custom JS validation; ESLint error (`unescaped '` on line 285). |
| `/become-trainer/verify` | `src/app/become-trainer/verify/page.js` | Public (`?token=`) | Calls `GET /api/trainer-application/verify?token=...` | Auto-verifies email token -> links `/` or `/become-trainer` | **HTTP 200**. |
| `/become-trainer/success` | `src/app/become-trainer/success/page.js` | Public (`?email=&id=`) | Displays inbox confirmation prompt | Back -> `/` | **HTTP 200**. |
| `/login` | `src/app/login/page.js` | Public (bare layout) | `signIn("credentials")` + `GET /api/auth/session` or Google OAuth | Email/password login, Google sign-in, -> `/register` | **HTTP 200**. `ROLE_HOME` omits `gym-owner` (routes them to `/` instead of `/gym-owner/dashboard`); Google hardcodes `/`. |
| `/register` | `src/app/register/page.js` | Public (bare layout) | `POST /api/register` -> auto `signIn("credentials")` | Name, email, password, Google sign-in, -> `/login` | **HTTP 200**. **Validation mismatch**: client `minLength={6}` vs server `>= 8` (`400` error). |
| `/set-password` | `src/app/set-password/page.js` | Public (`?token=`, bare) | `GET` & `POST /api/auth/set-password` | Invited trainer sets initial password (`minLength={8}`) -> `/login` | **HTTP 200**. |
| `/onboarding/[token]` | `src/app/onboarding/[token]/page.js` | Public token + phone gate (`customerOnboarding`) | `GET/POST /api/onboarding/${token}`, `CustomerOnboardingForm` | Verify phone -> fill details & Aadhaar ZIP -> `complete` -> `/` | **HTTP 200**. Proper loading, expired, locked (`423`), and complete states. |
| `/contact` | `src/app/contact/page.js` | Public | Static cards + `mailto:` + JSON-LD | Email support, `/book-demo` | **HTTP 200**. Placeholder address `"example, panchkula"`; initial `opacity:0` reveal invisible until scroll; invalid `text-wellnessLight`. |
| `/faq` | `src/app/faq/page.js` | Public | Accordion-style/list FAQ + JSON-LD | Navigate to `/contact`, `/privacy`, `/terms`, `/cookies` | **HTTP 200**. **Tablet `768px` bug**: fixed Navbar overlaps `<h1>` (`gapPx = -41px`). |
| `/privacy`, `/terms`, `/cookies` | `src/app/{privacy,terms,cookies}/page.js` | Public | Legal text + cross-links | Cross-navigation & `/` | **HTTP 200**. Placeholder `support@kpwellora.example` on all 3; Tablet `768px` Navbar overlap (`gapPx = -41px`). |

---

## 2. Customer Portal (`/user/*` — 9 Routes)

*Protected by `src/proxy.ts` (`auth.config.js`: `isUserRoute` permits **any** `isLoggedIn` role, not restricted strictly to `role === "user"`). Layout: `src/app/user/layout.js` (renders legacy `"FITPRO"` brand name; `loading.js` uses `DashboardLoading`).*

| Route URL | File Path | Access / Guards | Components & Calls | Key Actions & Notes |
|---|---|---|---|---|
| `/user/dashboard` | `src/app/user/dashboard/page.js` | Logged-in (`auth()` -> `/login`) | Server: `getBookingsByUser` (if `directBooking`), `getApplicationByUserId`, `findPendingOnboardingLeadsForUser` | Onboarding reminder CTA -> `/user/onboarding`; demo CTA -> `/book-demo`; trainer recruitment card -> `/become-trainer`. **307 -> `/login`** verified unauthenticated. |
| `/user/bookings` | `src/app/user/bookings/page.js` | `directBooking` (redirects `/user/dashboard` when false) + `auth()` | `BookingCard`, `ReviewModal` (`POST /api/reviews`) | Direct booking history & trainer reviews (currently redirected). |
| `/user/onboarding` | `src/app/user/onboarding/page.js` | Client (API checks `role === "user"`) | `GET/POST /api/user/onboarding`, `CustomerOnboardingForm` | Multi-lead selector + Aadhaar KYC upload. **Bug**: missing `key={activeLead.leadId}` prevents prefill reset when switching leads; non-`user` sees misleading empty message. |
| `/user/profile` | `src/app/user/profile/page.js` | `auth()` -> `/login` | Server `getUserById`, Client `ProfileClient.jsx` -> `PATCH /api/user/profile` | Edit name, phone, location, photo URL, bio (max 500). Email read-only. |
| `/user/settings` | `src/app/user/settings/page.js` | `auth()` -> `/login` | `SettingsClient.jsx` -> `GET/PATCH/PUT /api/user/settings` | Notification toggles + password change (`minLength={6}`). |
| `/user/training` | `src/app/user/training/page.js` | `auth()` (**missing `directBooking` flag check**) | Server `getEnrollmentsByUserId`, `getBookingsByUser`, `getPackageBySlug`, `getVideosByTrainer` | **Critical Privacy Leak**: `getEnrollmentsByUserId` returns ALL enrollments in DB; imports non-existent `formatDate`; white-on-white `pending` badge; `/videos?trainer=` ignored by `/videos`. **307 -> `/login`** verified unauthenticated. |
| `/user/videos` | `src/app/user/videos/page.js` | Client (`GET /api/user/videos` checks `role === "user"`) | Search + video cards -> `/user/videos/${id}` | **Gap**: unlocks only via legacy `bookings` (`type: "session"`), not via Sales `enrollments`. |
| `/user/videos/[videoId]` | `src/app/user/videos/[videoId]/page.js` | **Missing `auth()` & stubbed access check** | Server `getApprovedVideoById`, `VideoPlayer.jsx` | **Critical Authz Bug**: `getVideoAccess()` returns `{ hasAccess: true }` unconditionally; raw YouTube `watch?v=` URLs fail inside `<iframe>`. |
| `/user/loading.js` | `src/app/user/loading.js` | N/A (Suspense fallback) | `DashboardLoading` | Spinner/skeleton state for `/user/*` routes. |

---

## 3. Admin Portal (`/admin/*` — 21 Routes)

*Protected by `src/proxy.ts` (`role === "admin"`) + per-page `auth()` / `requireAdmin()`. Layout: `src/app/admin/layout.js` (`NotificationBell`, sidebar; exact `pathname === item.href` breaks highlight on nested `[id]` routes).*

| Route URL | File Path | Access / Flags | Server Calls / Client APIs | Actions & Observed Issues |
|---|---|---|---|---|
| `/admin/dashboard` | `src/app/admin/dashboard/page.js` | `admin` | Server aggregations + `getRevenueSummary()` | **Bugs**: reads undefined `stat.hoverIconColor`; checks lowercase `"pending"/"confirmed"/"completed"` vs Title Case `demoBookings` statuses (all badges red); `totalUsers - totalTrainers - 1` assumption. **307 -> `/login`** verified. |
| `/admin/applications` | `src/app/admin/applications/page.js` | `admin` (**missing `trainerVerification` flag**) | Server `listTrainerApplications()`, `ApplicationsTable` | Filter by stage tab & search -> `/admin/applications/[id]`. **307 -> `/login`** verified. |
| `/admin/applications/[id]` | `src/app/admin/applications/[id]/page.js` | `admin` (**missing `trainerVerification` flag**) | `PATCH /api/admin/applications/[id]`, `POST .../invite`, links `/api/files/[id]` | Shortlist, schedule/score interview, pass, invite (with upgrade confirm), reject. Free-text interview datetime. |
| `/admin/bookings` | `src/app/admin/bookings/page.js` | `admin` | Server `listDemoBookings`, `BookingStatusActions` (`PATCH /api/sales/demo-bookings/[id]`) | Filter/search bookings, mark Completed/No Show/Cancel. Note `src/components/admin/AdminBookingsTable.jsx` is unused/orphaned. |
| `/admin/compliance` | `src/app/admin/compliance/page.js` | `admin` (**missing `trainerVerification` page guard**) | Server `listComplianceTrainers()` | Read-only queues (identity, police, 30-day renewals/strikes). Reachable directly even when flag is `false`. **307 -> `/login`** verified. |
| `/admin/customers` | `src/app/admin/customers/page.js` | `admin` + `customerOnboarding` (`notFound` if off) | Server `listPossibleMatches()`, Client `POST /api/admin/customers/lookup`, `POST .../matches/[id]` | Exact HMAC identity lookup + confirm/unlink possible customer collisions. |
| `/admin/customers/[id]` | `src/app/admin/customers/[id]/page.js` | `admin` + `customerOnboarding` | Server `getCustomerTimeline`, Client `PATCH /api/admin/customers/[id]`, `/api/files/[id]` | Override frozen lookup key / un-enrolled lead type. **Bug**: `CustomerOverrideActions` lacks `catch` blocks (swallows network errors). |
| `/admin/enrollments` | `src/app/admin/enrollments/page.js` | `admin` | Server `listEnrollments`, `StatusBadge` | Status filter chips across all package enrollments. |
| `/admin/gyms` | `src/app/admin/gyms/page.js` | `admin` (**missing `FEATURES.gyms` guard**) | `GymsManager.jsx` -> `POST /api/admin/gyms`, `PATCH/DELETE /api/admin/gyms/[id]`, `POST .../assign-owner` | Create/edit/delete gyms, assign gym owner by email. Shown in sidebar despite `gyms: false`. **307 -> `/login`** verified. |
| `/admin/listing-requests` | `src/app/admin/listing-requests/page.js` | `admin` | Server `getPendingListingRequests()`, `PATCH /api/admin/listing-requests/[userId]` | Approve or reject trainer public directory requests with notes. |
| `/admin/packages` | `src/app/admin/packages/page.js` | `admin` | Server `listPackages({ activeOnly: false })` | View demo & main packages -> `/admin/packages/new`, `/admin/packages/[slug]`. |
| `/admin/packages/new` & `[slug]` | `src/app/admin/packages/{new,[slug]}/page.js` | `admin` | `PackageForm.jsx` -> `POST /api/admin/upload`, `POST /api/admin/packages`, `PATCH /api/admin/packages/[slug]` | Create/edit packages & upload WebP/PNG/JPG covers. Missing HTML `required` on Name/Slug/Price inputs. |
| `/admin/payments` | `src/app/admin/payments/page.js` | `admin` | Server `getRevenueSummary()`, paid `leads`, refunded `enrollments` | Read-only gross/net revenue, package breakdown, recent payments. |
| `/admin/payouts` | `src/app/admin/payouts/page.js` | `admin` | `AdminPayoutsClient.jsx` -> `PATCH /api/admin/payouts/[id]` | Mark due trainer payouts Paid or Void. |
| `/admin/profile` | `src/app/admin/profile/page.js` | `admin` | Read-only `session.user` | Displays admin name/email/role. |
| `/admin/refunds` | `src/app/admin/refunds/page.js` | `admin` | `RefundActions.jsx` -> `POST /api/admin/refunds/[id]` | Process Razorpay refunds (partial/full) or grant extra trial trainer attempts. |
| `/admin/settings` | `src/app/admin/settings/page.js` | `admin` | `SettingsClient.jsx` -> `/api/user/settings` | Email notifications toggle + change password. |
| `/admin/trainers` | `src/app/admin/trainers/page.js` | `admin` | Server `users` + `getAllTrainerProfilesMap()`, `TrainersTable` | Search trainers -> `/admin/trainers/[userId]`, `/trainers/[userId]`. |
| `/admin/trainers/[userId]` | `src/app/admin/trainers/[userId]/page.js` | `admin` (**missing `trainerVerification` flag**) | `TrainerComplianceActions` -> `PATCH .../verification`, `POST/DELETE .../strikes`, `/api/files/[id]` | Approve/reject identity/selfie/police, suspend/reinstate, issue/remove strikes. |
| `/admin/users` | `src/app/admin/users/page.js` | `admin` | `UsersTable` -> `POST /api/admin/users`, `PATCH /api/admin/users/[id]` | Search/filter users, change role, create login. Button says `"Create Sales Account"` for multi-role modal. |
| `/admin/videos` & `[trainerId]` | `src/app/admin/videos/{page,[trainerId]/page}.js` | `admin` | `TrainerVideoCards`, `TrainerVideoReview` -> `PATCH /api/admin/videos/[id]` | Group videos by trainer; preview `<video>` modal; approve/reject videos. |

---

## 4. Sales Portal (`/sales/*` — 5 Routes)

*Protected by `src/proxy.ts` + `requireSales()` (`sales` or `admin`). Layout: `src/app/sales/layout.js` + `SalesShell.jsx` (`NotificationBell`).*

| Route URL | File Path | Access / Guards | Server Calls / Client APIs | Key Actions & Notes |
|---|---|---|---|---|
| `/sales/dashboard` | `src/app/sales/dashboard/page.js` | `sales` / `admin` | `getLeadStats()`, `getDemoBookingStats()`, `listLeads({ limit: 8 })` | Pipeline KPI cards linking to filtered `/sales/leads` & `/sales/demo-bookings` queues. **307 -> `/login`** verified unauthenticated. |
| `/sales/leads` | `src/app/sales/leads/page.js` | `sales` / `admin` | `listLeads({ status, q })` + `demoBookings` latest aggregation | Search, status & due-followup chips, open `/sales/leads/[leadId]`. |
| `/sales/leads/[id]` | `src/app/sales/leads/[id]/page.js` | `sales` / `admin` | `OnboardingPanel` (`POST .../onboarding`, `.../fill`), `EnrollmentPanel` (`POST .../enrollment`, `POST .../sessions`, `PATCH /api/sales/enrollments/[id]`, `POST .../slots`, `PATCH .../demo-bookings/[id]`), `CreateDemoBooking` (`GET /api/trainers/public`, `POST /api/sales/demo-bookings`), `LeadActions` (`PATCH /api/sales/leads/[id]`) | End-to-end lead coordination console. **Bug**: `CreateDemoBooking.jsx:75` does not reset `setBusy(false)` on submit success; `GET /api/trainers/public` doesn't pre-filter by `checkTrainerSelectable` (enforced on POST). |
| `/sales/demo-bookings` | `src/app/sales/demo-bookings/page.js` | `sales` / `admin` | `listDemoBookings({ status, date })`, `SalesRescheduleActions`, `BookingStatusActions` -> `PATCH /api/sales/demo-bookings/[id]` | Approve trainer reschedules (with customer confirmation checkbox), mark Completed/No Show/Cancel. `Today` and status chips cannot combine. |
| `/sales/settings` | `src/app/sales/settings/page.js` | `sales` / `admin` | `SettingsClient.jsx` -> `/api/user/settings` | Email notifications toggle + change password. |

---

## 5. Trainer Portal (`/trainer/*` — 13 Routes)

*Protected by `src/proxy.ts` (`trainer` or `admin`). Layout: `src/app/trainer/layout.js` + `TrainerShell.jsx` (locks sidebar when `FEATURES.trainerVerification === true` and stage not verified).*

| Route URL | File Path | Access / Guards | Server Calls / Client APIs | Key Actions & Observed Issues |
|---|---|---|---|---|
| `/trainer/dashboard` | `src/app/trainer/dashboard/page.js` | `trainer` / `admin` | Active enrollments, `demoBookings`, reviews, `getTrainerLeaderboardData`, `WeeklyLeaderboardBanner` | Links to `/trainer/demo-bookings` (redirect!). `"Sessions Needing Attention"` includes `"Confirmed"` sessions. **307 -> `/login`** verified. |
| `/trainer/sessions` | `src/app/trainer/sessions/page.js` | `trainer` / `admin` | `getTrainerSchedule`, `demoBookings`, `leads` slots, `DemoBookingActions` (`PATCH /api/trainer/demo-bookings/[id]`) | **Critical Bug (line 49)**: queries `status: "Reschedule Requested"` instead of `"Rescheduled"`, hiding rescheduled sessions from `Needs Response`. Sidebar points to `/trainer/demo-bookings`, so no nav item highlights here. |
| `/trainer/demo-bookings` | `src/app/trainer/demo-bookings/page.js` | None (redirect only) | Unconditional `redirect("/trainer/sessions")` | Legacy redirect still linked from `TrainerShell`, `dashboard`, `clients`, and `bookings`. |
| `/trainer/bookings` | `src/app/trainer/bookings/page.js` | `directBooking` (redirects `/trainer/demo-bookings` -> `/trainer/sessions`) | `BookingsList.jsx` -> `PATCH /api/bookings/[id]` | Unreachable while `directBooking: false`; double redirect. |
| `/trainer/clients` | `src/app/trainer/clients/page.js` | `trainer` / `admin` | `listEnrollmentsByTrainer`, `demoBookings` aggregation | Read-only active/trial & demo clients. Orphaned `ClientsList.jsx` has a dead `<MoreVertical />` button. |
| `/trainer/leaderboard` | `src/app/trainer/leaderboard/page.js` | `trainer` / `admin` | `LeaderboardClient.jsx` -> `GET /api/trainer/leaderboard?period=...` | Period tabs (`week`, `month`, `all`), rank spotlight, top-3 podium, list. Works cleanly. |
| `/trainer/profile` | `src/app/trainer/profile/page.js` | `trainer` / `admin` | `ProfileView` (`POST .../toggle-listing`, `POST .../reapply-gym`), `ProfileEditForm` (`GET /api/gyms/public`, `PATCH /api/trainer/profile`) | **Critical Bug**: `toggle-listing` and `isTrainerProfileComplete()` require `price > 0`, which is missing from both `ProfileEditForm` and `PATCH /api/trainer/profile`. Shows gym dropdown even with `gyms: false`. |
| `/trainer/onboarding` | `src/app/trainer/onboarding/page.js` | `trainer` / `admin` (**missing `trainerVerification` flag**) | `TrainerOnboardingClient` -> 5 `/api/trainer/onboarding/*` POSTs | **Bugs**: Admin role gets 403 from APIs; Card 1 requires non-editable `price`; page accessible directly despite `trainerVerification: false`. **307 -> `/login`** verified. |
| `/trainer/videos` | `src/app/trainer/videos/page.js` | `trainer` / `admin` | Server `getVideosByTrainer`, `TrainerVideosList` | **Critical Bug**: `VideosManager.jsx` (upload/demo/delete) is never imported! Empty state loops to `/trainer/dashboard`; pending/rejected video links 404 on `/videos/[id]`. |
| `/trainer/reviews` | `src/app/trainer/reviews/page.js` | `trainer` / `admin` | Server `getReviewsByTrainer`, `getTrainerRatingSummary` | Read-only rating summary & client reviews. |
| `/trainer/schedule` | `src/app/trainer/schedule/page.js` | `trainer` / `admin` | `ScheduleClient.jsx` -> `GET/PATCH /api/trainer/schedule` | Weekly availability grid. ESLint error (`fetchSchedule` declared after `useEffect` call). |
| `/trainer/earnings` | `src/app/trainer/earnings/page.js` | `trainer` / `admin` | `src/components/trainer/EarningsClient.jsx` -> `GET /api/trainer/earnings` | **Bugs**: API rejects `admin` with 401; client silently swallows failures; duplicate unused `src/app/trainer/earnings/EarningsClient.jsx` expects wrong payload key `earnings`. |
| `/trainer/settings` | `src/app/trainer/settings/page.js` | `trainer` / `admin` | `SettingsClient.jsx` -> `/api/user/settings` | Email + booking notification toggles & password change. |

---

## 6. Gym Owner Portal (`/gym-owner/*` — 4 Routes)

*Protected by `src/proxy.ts` (`gym-owner` or `admin`). **Missing `FEATURES.gyms` guard across layout and all pages; missing `loading.js` and `NotificationBell`; layout brands as `"FITPRO"`.***

| Route URL | File Path | Access / Guards | Server / Client Calls | Key Actions & Observed Issues |
|---|---|---|---|---|
| `/gym-owner/dashboard` | `src/app/gym-owner/dashboard/page.js` | `gym-owner` / `admin` | Server `getGymByOwnerId`, `trainerProfiles` counts | Gym overview & pending trainer counts. **307 -> `/login`** verified unauthenticated. |
| `/gym-owner/profile` | `src/app/gym-owner/profile/page.js` | `gym-owner` / `admin` | `GymProfileSection`, `GymProfileEditor` -> `PATCH /api/gym-owner/profile` | **Bug**: `onSaved` closes editor without calling `router.refresh()` or updating state (stale UI until reload). |
| `/gym-owner/trainers` | `src/app/gym-owner/trainers/page.js` | `gym-owner` / `admin` | `TrainerRequestsList` -> `PATCH /api/gym-owner/trainers/[userId]` | Approve/reject pending trainer affiliations; cannot remove approved trainers. |
| `/gym-owner/settings` | `src/app/gym-owner/settings/page.js` | `gym-owner` / `admin` | `SettingsClient.jsx` -> `/api/user/settings` | Email notifications toggle + change password. |
