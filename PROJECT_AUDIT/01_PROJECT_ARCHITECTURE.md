# 01 — Project Architecture Overview

## 1. Platform Summary

**KP WELLORA** (repository `fit-pro-demo-platform`) is a full-stack Next.js App Router platform for selling and coordinating **in-home personal fitness training** across India. Customers browse packages, trainers, and workout videos publicly, book a **Demo** or **Main Package** via Razorpay online checkout, and complete digital identity onboarding (UIDAI Aadhaar Offline e-KYC). Behind the scenes, internal portals serve **Sales** (lead coordination, slot management, intro trials, session scheduling), **Trainers** (session workflow, availability schedule, earnings, leaderboard, onboarding verification, videos), **Admin** (packages, users, trainer recruitment & compliance, customer identity matching, refunds, payouts, bookings/enrollments/revenue), and **Gym Owners** (behind a feature flag).

---

## 2. Technology Stack

| Layer | Technology | Version / Notes |
|---|---|---|
| Frontend Framework | Next.js (App Router) + React + React Compiler | `next@16.3.4`, `react@19.2.8`, `babel-plugin-react-compiler@1.0.0`, JS (`jsconfig.json`) |
| Styling & UI | Tailwind CSS v4 + Lucide Icons + Framer Motion | `tailwindcss@^4`, `@tailwindcss/postcss@^4`, `lucide-react@^0.469.0`, `framer-motion@^13.1.1` |
| Backend Runtime | Next.js Route Handlers (`src/app/api/**`) + Server Components | Node.js runtime |
| Database | MongoDB (Native Driver — primary) | `mongodb@^7.6.0` via `src/lib/mongodb.js` & `src/lib/db.js` |
| Secondary ODM (Unused) | Mongoose | `mongoose@^9.9.5` in `src/lib/mongoose.js` (not imported anywhere in `src/`) |
| Authentication | Auth.js / NextAuth v5 (beta) | `next-auth@^5.0.0-beta.32`, JWT strategy, Credentials (`bcryptjs`) + Google OAuth |
| Payments & Refunds | Razorpay Node SDK + Checkout JS + Webhooks | `razorpay@^2.9.8` (`src/lib/razorpay.js`) |
| File Storage | Vercel Blob (Public & Private Stores) | `@vercel/blob@^2.8.2` (`src/lib/privateStorage.js` + public upload routes) |
| Identity Verification | UIDAI Aadhaar Offline Paperless e-KYC | `@zip.js/zip.js`, `@xmldom/xmldom`, `xml-crypto`, bundled `.cer` (`src/lib/aadhaarOffline.js`) |
| Email Notifications | Resend REST API (optional/fail-open) | `https://api.resend.com/emails` via native `fetch` (`src/lib/notifications.js`) |
| Bot Protection | Cloudflare Turnstile (optional) + Honeypot | `https://challenges.cloudflare.com/turnstile/v0/siteverify` (`src/lib/turnstile.js`) |
| Linting & Testing | ESLint 9 (`eslint-config-next`) + `node --test` | Unit tests (`src/lib/__tests__/*.test.mjs`) & in-memory integration tests (`tests/integration/*.test.mjs`) |
| Deployment / Cron | Vercel (`vercel.json`) | Daily compliance cron (`/api/cron/trainer-compliance` at `0 3 * * *` UTC) |

---

## 3. Repository & Module Structure

```text
FitPro-Demo-Platform/
├── auth.config.js                # Edge-safe Auth.js authorized() role routing policy
├── next.config.mjs               # Image domains, WebP/AVIF formats, HTTP security headers
├── vercel.json                   # Vercel Cron schedule (/api/cron/trainer-compliance)
├── .env.example                  # Documented environment variable contract
├── docs/                         # DECISIONS.md, NOTIFICATIONS.md, QA-CHECKLIST.md
├── public/                       # Static logos, brand WebP imagery, /images/*
├── tests/integration/            # In-memory DB integration flows (fakedb.mjs + flow..flow5)
└── src/
    ├── auth.js                   # Full NextAuth config (Google + rate-limited Credentials + JWT sync)
    ├── proxy.ts                  # Route matcher protecting /user, /trainer, /admin, /sales, /gym-owner
    ├── data/                     # Legacy static demo seed arrays (trainers.js, videos.js)
    ├── styles/ & app/globals.css # Global theme tokens (@theme --color-wellness: #86bb27, animations)
    ├── components/
    │   ├── about/                # About page sections (AboutHero, WhatWeDo laptop embed, etc.)
    │   ├── admin/                # Admin client tables/actions (Applications, Refunds, Compliance, Users, etc.)
    │   ├── bmi/                  # Interactive BMI calculator widget
    │   ├── booking/              # DemoRequestForm (slots + Razorpay Checkout modal)
    │   ├── home/                 # Hero carousel, PackagesPreview, HowItWorks iPhone embed, Testimonials, etc.
    │   ├── layout/               # Chrome, Navbar (desktop), Bottomnav (mobile), Footer
    │   ├── notifications/        # NotificationBell (polling + team/personal inbox)
    │   ├── onboarding/           # CustomerOnboardingForm (Aadhaar ZIP upload + profile)
    │   ├── packages/             # PackagesView, PackageCard, PackageImage
    │   ├── providers/            # SessionWrapper (SessionProvider)
    │   ├── sales/                # SalesShell, OnboardingPanel, EnrollmentPanel, CreateDemoBooking, SlotPicker, LeadActions
    │   ├── settings/             # Shared SettingsClient (notification preferences + password change)
    │   ├── trainer/              # TrainerShell, TrainerOnboardingClient, EarningsClient, LeaderboardClient
    │   ├── trainers/             # TrainerCard, DemoBookingActions, TrainerVideoPreview, unused BookingModal/VideoSection
    │   ├── ui/                   # Reveal, AnimatedCounter, DashboardLoading, Decor, ScrollToTop, StarRating
    │   └── videos/               # VideoCard
    ├── lib/
    │   ├── db.js & mongodb.js    # MongoDB client promise cache & getDb()
    │   ├── adminAuth.js / salesAuth.js / roleAuth.js # Server-side session & role helpers
    │   ├── features.js           # Central runtime feature flag switches
    │   ├── aadhaarOffline.js     # Aadhaar Offline ZIP decrypt, XMLDSig verify, DEMOG compare
    │   ├── customerId.js         # HMAC-SHA256 customer lookup key builder
    │   ├── customerMatching.js   # New / Returning / Demo-only / Refunded / Collision classifier
    │   ├── enrollmentRules.js    # Pure enrollment & trial-attempt finite state machine
    │   ├── pipelineRules.js      # Pure booking -> lead status transition rules & IST helpers
    │   ├── preferredSlots.js     # Pure customer preferred-slot & trainer reschedule filter
    │   ├── trainerStageRules.js / trainerEligibility.js / trainerStrikeRules.js / trainerScheduleRules.js
    │   ├── leaderboardRules.js / payoutRules.js / rateLimitRules.js / fileValidation.js / urlValidation.js
    │   ├── notifications.js      # Resend email dispatcher + MongoDB notification creator
    │   ├── privateStorage.js     # Private Vercel Blob wrapper + audit metadata registry
    │   ├── razorpay.js           # Razorpay client instance
    │   ├── turnstile.js          # Turnstile verifier
    │   ├── models/               # 22 MongoDB model & orchestrator modules (18 collections)
    │   └── __tests__/            # 13 unit test suites (65 subtests)
    └── app/
        ├── (public routes)       # /, /about, /packages, /bmi-calculator, /trainers*, /videos*, /gyms*,
        │                         # /book-demo, /demo-request-success, /become-trainer*, /login, /register,
        │                         # /set-password, /onboarding/[token], /contact, /faq, /privacy, /terms, /cookies
        ├── user/                 # Customer portal (9 routes)
        ├── trainer/              # Trainer portal (13 routes)
        ├── sales/                # Sales portal (5 routes)
        ├── admin/                # Admin portal (21 routes)
        ├── gym-owner/            # Gym Owner portal (4 routes)
        └── api/                  # 76 API route files across public, auth, cron, webhooks, and role namespaces
```

---

## 4. Architecture & Request Lifecycle

1. **Request Routing (`src/proxy.ts` + `auth.config.js`):**
   - Incoming requests to `/user/*`, `/trainer/*`, `/admin/*`, `/sales/*`, `/gym-owner/*` pass through NextAuth's proxy middleware (`authorized()` callback in `auth.config.js`), which verifies the signed JWT session cookie and checks role access (`admin`, `sales`, `trainer`, `gym-owner`, or any authenticated user for `/user/*`). Unauthorized requests redirect (`307`) to `/login?callbackUrl=...`.
2. **Server Components & Client Hydrations:**
   - Most dashboard pages (`admin`, `sales`, `trainer`, `gym-owner`, `user/dashboard`, `user/training`, `packages`, `about`) are **Server Components** that verify `auth()` / `requireAdmin()` / `requireSales()` directly and read MongoDB collections via `src/lib/models/*`.
   - Interactive mutations happen from `"use client"` components via `fetch("/api/...")` followed by `router.refresh()` or local state updates.
3. **Database Access (`src/lib/mongodb.js` + `src/lib/db.js`):**
   - `getDb()` shares a global `MongoClient` promise (`maxPoolSize: 10, serverSelectionTimeoutMS: 5000, socketTimeoutMS: 20000`).
   - Collections have lazy `ensureIndexes()` helpers (notably missing on several core collections like `users`, `trainerProfiles`, `trainerVideos`, `gyms`, `reviews`).
4. **JWT Role Sync (`src/auth.js`):**
   - Auth.js issues stateless JWT sessions (`strategy: "jwt"`). Every 60 seconds (`roleSyncedAt`), `callbacks.jwt` queries MongoDB `users` by email to refresh `role`, `name`, and `id`. During background session refreshes, DB errors fail-soft with a warning log (`console.warn("auth.jwt DB refresh skipped:...")`) rather than forcing logouts; during active sign-in (`user` present), DB errors fail closed.

---

## 5. Active Feature Flags (`src/lib/features.js`)

| Flag | Current Value | Intended Effect | Observed Enforcement Gaps |
|---|---|---|---|
| `publicTrainerDirectory` | `true` | Enables `/trainers` nav & directory | Public API/pages active |
| `publicVideoLibrary` | `true` | Enables `/videos` nav & library | Public API/pages active |
| `gyms` | `false` | Hides Gym module (`/gyms`, `/gym-owner`, Admin Gyms) | **Unenforced on routes**: `/gyms`, `/gyms/[id]`, `/admin/gyms`, `/gym-owner/*`, `/api/gyms/public`, and trainer profile gym selector all remain active |
| `becomeTrainer` | `true` | Enables public trainer application `/become-trainer` | Active on Home CTA & route |
| `homeCategories` | `true` | Shows 4 fitness goal cards on `/` | Active |
| `directBooking` | `false` | Disables direct user→trainer booking & reviews | Enforced on `/api/bookings*`, `/api/reviews`, `/user/bookings`, `/trainer/bookings`; **missed** on `/user/training` and `/api/trainers/[id]/availability` |
| `customerOnboarding` | `true` | Enables onboarding links, Aadhaar e-KYC, hidden IDs, enrollment gate | Active across `/onboarding/[token]`, `/user/onboarding`, `/sales/leads/[id]`, `/admin/customers`; causes 17 older `flow`–`flow4` integration tests to fail |
| `trainerVerification` | `false` | Gates trainer verification onboarding, strikes, compliance queues | **Unenforced on pages**: `/trainer/onboarding`, `/admin/compliance`, `/admin/applications*`, `/admin/trainers/[userId]` remain directly reachable |
| `aadhaarSignatureCheck` | `false` | Controls UIDAI XMLDSig verification in `verifyAndExtractAadhaarOffline` | **Security impact**: defaults to `"manual"` (skips XML digital signature validation on uploaded Aadhaar ZIPs), causing `aadhaarOffline.test.mjs` test #2 to fail |

---

## 6. Third-Party Integrations & Environment Variables

| Integration | Env Vars Referenced (Values Never Exposed) | Fail-Safe / Missing Config Behavior |
|---|---|---|
| MongoDB Atlas | `MONGODB_URI` | Required at runtime; throws `MongoServerSelectionError` if unreachable (also breaks offline `next build --webpack` static prerendering of `/`) |
| Auth.js + Google OAuth | `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Credentials + Google sign-in; `onboardingCookie.js` falls back to hardcoded string if `AUTH_SECRET` and `CUSTOMER_KEY_SECRET` are unset |
| Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_WEBHOOK_SECRET` | Webhook returns `503` if `RAZORPAY_WEBHOOK_SECRET` unset; verify route returns `503` if `RAZORPAY_KEY_SECRET` unset |
| Vercel Blob | `BLOB_READ_WRITE_TOKEN` (public images/videos), `BLOB_PRIVATE_READ_WRITE_TOKEN` (KYC docs) | Private storage throws explicit `StorageConfigError` (`503`) if missing |
| Cloudflare Turnstile | `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Skipped when `TURNSTILE_SECRET_KEY` unset; **bug**: `/book-demo` form never renders Turnstile even if secret key is set |
| Resend Email | `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL`, `SALES_NOTIFY_EMAIL`, `ADMIN_NOTIFY_EMAIL` | Logs `[email not sent: ...]` and continues silently when unset |
| Internal Secrets & Site | `CUSTOMER_KEY_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_SUPPORT_EMAIL` | Live probe confirmed **`CRON_SECRET` is currently unset** (`GET /api/cron/trainer-compliance` returned `503`) |
