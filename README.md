# KP Wellora
 
A web app for booking in-home personal training. Customers book and pay for a demo, the sales team confirms a trainer and time, and customers complete onboarding before a trial or package starts.
 
## Tech stack
 
- Next.js (App Router) with React
- MongoDB
- NextAuth: Google and email/password sign-in
- Razorpay for payments
- Cloudflare R2 for file storage
- Resend for email
- Cloudflare Turnstile for bot protection (optional)
 
## Roles
 
Customer, trainer, sales, admin and gym owner.
 
## Customer flow
 
1. Book a demo and pay.
2. Sales confirms the trainer and time.
3. Sales sends an onboarding link, or the customer signs in and completes onboarding.
4. The customer views details and bookings under **My Package**.
 
The onboarding link lasts 7 days and asks for the booking phone number. My Package needs a verified email (Google sign-in or an emailed link).
 
## System design
 
```mermaid
flowchart TB
    subgraph Clients
        W[Desktop website]
        M[Mobile view]
        S[Staff dashboards: sales, admin, trainer]
    end
    subgraph App["Next.js app"]
        P[Pages]
        A[API routes]
        AU[NextAuth]
        L[Business rules and models]
    end
    DB[(MongoDB)]
    R2[(Cloudflare R2)]
    RZ[Razorpay]
    RS[Resend]
    TS[Turnstile]
    G[Google sign-in]
 
    W --> P
    M --> P
    S --> P
    P --> A
    A --> AU
    AU --> G
    A --> L
    L --> DB
    L --> R2
    A <--> RZ
    L --> RS
    A --> TS
```
 
### Main data
 
```mermaid
flowchart LR
    U[users] -. same email .-> LE[leads]
    LE --> DBK[demoBookings]
    LE --> C[customers]
    LE --> EN[enrollments]
```
 
## Flowcharts
 
### Booking and payment
 
```mermaid
flowchart TD
    A[Customer fills the demo form] --> B{Details valid and no time clash?}
    B -- No --> A
    B -- Yes --> C[Lead saved as payment pending]
    C --> D[Razorpay checkout]
    D --> E{Payment confirmed?}
    E -- No --> F[Lead stays pending]
    E -- Yes --> G[Team and customer notified]
    G --> H[Sales confirms trainer and time]
    H --> I[Booking confirmed]
```
 
### Onboarding
 
```mermaid
flowchart TD
    A{How does the customer start?}
    A -- Link from sales --> B[Enter booking phone number]
    B --> C{Matches?}
    C -- No --> B
    C -- Yes --> F[Fill onboarding form]
    A -- Signed in --> F
    A -- Sales fills it in --> F
    F --> G{Existing customer match}
    G -- Doubtful --> H[Admin review]
    G -- Clear or new --> I[Onboarding complete]
    H --> I
    I --> J[Trial or package can start]
```
 
A link locks after 5 wrong phone numbers and expires after 7 days.
 
### Who can see booking details
 
```mermaid
flowchart TD
    A[Customer opens the app] --> B{Signed in?}
    B -- No --> C{This device made a booking?}
    C -- Yes --> D[Status, trainer and time only]
    C -- No --> E[Default screen]
    B -- Yes, on My Package --> F{Email verified?}
    F -- No --> G[Confirm through emailed link]
    G --> H[Full package details]
    F -- Yes --> H
```
 
## Project structure
 
```
src/
  app/          Pages and API routes (app/api)
  components/   UI, including components/mobile for the mobile app view
  lib/          Business rules, database models and tests
  data/         Static data
  styles/       Styles
  auth.js       Sign-in setup
  proxy.ts      Request proxy
```
 
## Setup
 
You need Node.js, a MongoDB database and the project's `package.json`.
 
```bash
npm install
npm run dev
```
 
Then open http://localhost:3000.
 
## Environment variables
 
Create `.env.local` in the project root. Never commit it.
 
| Variable | Used for |
|---|---|
| `MONGODB_URI` | Database connection |
| `AUTH_SECRET` | Signing sessions and cookies |
| `CUSTOMER_KEY_SECRET` | Customer matching keys |
| `NEXT_PUBLIC_APP_URL` | Public site address |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Payments |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Payment window in the browser |
| `RAZORPAY_WEBHOOK_SECRET` | Payment webhook |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | File storage access |
| `R2_PUBLIC_BUCKET`, `R2_PUBLIC_URL`, `R2_PRIVATE_BUCKET` | File storage buckets |
| `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL` | Sending email |
| `ADMIN_NOTIFY_EMAIL`, `SALES_NOTIFY_EMAIL` | Team alerts |
| `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER` | Support contacts |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Bot protection |
| `CRON_SECRET` | Scheduled trainer compliance job |
 
Google sign-in also needs its client ID and secret, as named in your NextAuth setup (usually `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`).
 
## Feature switches
 
Set these in `src/lib/features.js`.
 
| Switch | Current | Controls |
|---|---|---|
| `publicTrainerDirectory` | on | Public trainers page |
| `publicVideoLibrary` | on | Public videos page |
| `gyms` | off | Gym pages and gym owner area |
| `becomeTrainer` | on | Trainer application page |
| `homeCategories` | on | Categories on the home page |
| `directBooking` | off | Customers booking trainers directly |
| `customerOnboarding` | on | Customer onboarding |
| `customerAadhaarKyc` | off | Aadhaar e-KYC for customers |
| `customerPackagePage` | on | My Package page |
| `trainerVerification` | off | Trainer verification and eligibility |
| `aadhaarSignatureCheck` | off | Aadhaar digital signature check |
 
## Mobile view
 
Screens under 768px get an app-style layout with a guided tour (the **?** icon reopens it). While logged out, a device that made a booking can see its status for 30 days.
 
## Tests
 
From the `src` folder:
 
```bash
node --test lib/__tests__/*.test.mjs
```
 
The last run had 65 passing and 1 failing (the Aadhaar test file, which also failed before the recent changes).
 
## Before going live
 
- Update the Privacy, Terms and FAQ pages, which still mention Aadhaar for customers.
- Apply the verified-email check to the signed-in mobile screens, which still match bookings by email alone.
 