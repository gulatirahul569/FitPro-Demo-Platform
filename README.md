# KP WELLORA — Personal Training Platform

KP WELLORA sells at-home personal training. A customer pays online for a **demo session** or a **main package**; the KP WELLORA sales team then arranges a trainer and a time. This repository is the website plus the internal tools (sales, trainer, admin).

Live: https://fit-pro-demo-platform.vercel.app/

## Stack

Next.js (App Router, JavaScript) · React · Tailwind CSS · MongoDB · Auth.js (credentials and Google) · Razorpay · Vercel Blob · Resend (optional email)

## How a customer moves through the system

All sessions are booked through the demo form. Customers do **not** book trainers directly yet (feature flag `directBooking` in `src/lib/features.js`, off).

**Demo package**

1. Customer fills the form at `/book-demo` and pays (Razorpay). A **lead** is created; it becomes visible to sales only after payment is confirmed.
2. Sales creates a **demo booking** with a trainer and **one of the 3 times the customer chose** (a dropdown; the server enforces it).
3. The trainer accepts, declines, or proposes **one of the customer's other times**. Sales approves a new time after the customer agrees.
4. The session happens and is marked **Completed**.

**Main package**

1. Customer pays from the form. Sales opens the lead and chooses:
   - **New customer** → trial first. The customer tries a trainer in an intro session. If not happy, up to **3 trainers** can be tried. If all are rejected, the package goes to **Refund Review**.
   - **Returning customer** → the package starts directly.
2. When the customer approves a trainer, the package becomes **Active** and regular sessions are scheduled with that trainer.
3. Admin handles **Refund Review**: refund the customer (amount decided by admin, sent through Razorpay) or give another trainer attempt.

The lead status, trainer attempts and package sessions are kept in step automatically from every screen (`src/lib/pipelineRules.js`, `src/lib/models/pipelineSync.js`).

## Roles

| Role | Area | Does |
|---|---|---|
| user | `/user` | Profile, settings |
| sales | `/sales` | Leads, demo bookings, packages, trainer rotation |
| trainer | `/trainer` | Accept/decline/reschedule sessions, mark completed, profile, videos |
| admin | `/admin` | Packages, trainers, applications, bookings, customer packages, payments, refunds |
| gym-owner | `/gym-owner` | Behind a feature flag |

## Where the logic lives

| What | File |
|---|---|
| Lead statuses and options | `src/lib/leadOptions.js` |
| Trainer rotation, refund and session rules (pure, tested) | `src/lib/enrollmentRules.js` |
| Booking status → lead status rules (pure, tested) | `src/lib/pipelineRules.js` |
| The customer's preferred times: what sales and trainers may pick (pure, tested) | `src/lib/preferredSlots.js` |
| Package enrollments (database layer) | `src/lib/models/enrollment.js` |
| Scheduling intro and package sessions | `src/lib/models/enrollmentSessions.js` |
| Keeping lead, attempt and sessions in step | `src/lib/models/pipelineSync.js` |
| Demo bookings and double-booking protection | `src/lib/models/demoBooking.js` |
| Revenue (from real payments) | `src/lib/models/revenue.js` |
| Email and bell notifications | `src/lib/notifications.js`, `src/lib/models/notification.js` (who gets what: `docs/NOTIFICATIONS.md`) |

Money rules: payment lives **only on the lead** (`amount` in paise). Bookings never carry package money, so a package is never counted once per session. Revenue and refunds are read from leads and enrollments.

## Getting started

```bash
npm install
cp .env.example .env.local    # fill in the values
npm run dev
```

Environment variables are listed in `.env.example`. Email is optional; without `RESEND_API_KEY` messages are only logged.

## Tests

```bash
npm test                  # rules: trainer rotation, refunds, booking → lead status
npm run test:integration  # full flows against an in-memory database stand-in
```

The integration tests run the real model code against a small in-memory stand-in for MongoDB, so they check the logic and wiring but are **not** a replacement for trying the flows once on a real test database.

## Deploying

1. Before the first deploy with the double-booking protection, check that `demoBookings` has no duplicate confirmed slots (the unique index cannot be created otherwise, and the app logs a message):

   ```js
   db.demoBookings.aggregate([
     { $match: { status: { $in: ["Confirmed", "Completed"] } } },
     { $group: { _id: { trainerId: "$trainerId", date: "$date", time: "$time", status: "$status" }, n: { $sum: 1 }, ids: { $push: "$bookingId" } } },
     { $match: { n: { $gt: 1 } } }
   ])
   ```

2. Set the environment variables, including the Razorpay webhook secret.
3. Walk through `docs/QA-CHECKLIST.md` on a test database with Razorpay in test mode.

## Still to do

- Customer-facing status page. Reminders before sessions, and WhatsApp or push notifications (today: email, the bell for staff, and a prefilled WhatsApp link for sales).
- Refund policy rules (today the admin enters the amount).
- Trainer payouts (the trainer earnings page shows session counts only).
- Direct booking by customers (`directBooking` flag) in a later phase.
- Real contact details on the terms, privacy and cookies pages.
