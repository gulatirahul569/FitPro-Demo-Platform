# 08 — Complete Application Flowcharts

---

## 1. High-Level Entry, Routing & Role Architecture

```mermaid
flowchart TD
    User["Visitor / User Browser"] --> NextProxy["src/proxy.ts (Auth Guard)"]
    NextProxy -->|"Public Route"| PublicApp["Public App Routes (/, /packages, /trainers, /videos, /book-demo, /become-trainer, /onboarding)"]
    NextProxy -->|"Protected Route (/user, /trainer, /sales, /admin, /gym-owner)"| AuthCheck{"auth.config.js authorized()"}
    AuthCheck -->|"Unauthenticated"| RedirectLogin["307 Redirect -> /login?callbackUrl=..."]
    AuthCheck -->|"Wrong Role"| Forbidden["Access Denied / Redirect to /login"]
    AuthCheck -->|"role: user"| UserPortal["/user/* Dashboard, Onboarding, Profile, Videos, Settings"]
    AuthCheck -->|"role: trainer"| TrainerPortal["/trainer/* Dashboard, Sessions, Schedule, Profile, Leaderboard, Earnings"]
    AuthCheck -->|"role: sales"| SalesPortal["/sales/* Dashboard, Leads, Onboarding Ops, Enrollments, Demo Bookings"]
    AuthCheck -->|"role: admin"| AdminPortal["/admin/* Packages, Users, Applications, Compliance, Customers, Refunds, Payouts"]
    AuthCheck -->|"role: gym-owner"| GymPortal["/gym-owner/* (Legacy / Flag gyms: false)"]
```

---

## 2. Authentication & Session Refresh Flow

```mermaid
flowchart TD
    LoginUI["/login UI (Credentials or Google OAuth)"] --> AuthChoice{"Sign-In Method"}
    AuthChoice -->|"Credentials"| RL["Rate Limit Check (15 / 15m per IP & email in rateLimits)"]
    RL -->|"Exceeded"| Reject429["Return null -> Invalid Credentials UI"]
    RL -->|"Allowed"| FindUser["getUserByEmail(email) in users"]
    FindUser --> Bcrypt["bcrypt.compare(password, user.password)"]
    Bcrypt -->|"Mismatch"| Reject429
    Bcrypt -->|"Match"| JWTIssue["callbacks.jwt() Issue Stateless JWT (id, role, name, email)"]
    AuthChoice -->|"Google OAuth"| GoogleSignIn["callbacks.signIn()"]
    GoogleSignIn -->|"New Email"| CreateUser["createUser(role: 'user') in users"]
    GoogleSignIn -->|"Existing Email"| JWTIssue
    CreateUser --> JWTIssue
    JWTIssue --> RoleSync["Subsequent Requests: Refresh DB role every 60s (Fail-soft on background check)"]
    RoleSync --> RoleRedirect["Client ROLE_HOME Redirect (admin/trainer/sales -> /role/dashboard; user or gym-owner -> /)"]
```

---

## 3. Customer Payment, Lead & Identity Onboarding Flow

```mermaid
flowchart TD
    Start["/book-demo Form + 3 Preferred Slots"] --> PostLead["POST /api/demo-requests"]
    PostLead --> Validate["Honeypot + Rate Limit + Turnstile Check + DB Package Price + Slot Validation"]
    Validate -->|"Invalid"| Err400["400/429 JSON Error Shown"]
    Validate -->|"Valid"| SavePending["Insert Lead in leads (status: 'Pending Payment', paymentStatus: 'pending')"]
    SavePending --> RazorpayOrder["Create Razorpay Order (amount in paise)"]
    RazorpayOrder --> Modal["Open Razorpay Checkout JS Modal"]
    Modal -->|"Abandoned / Failed"| StayHidden["Lead Stays Hidden from Sales"]
    Modal -->|"Success Callback"| VerifyAPI["POST /api/demo-requests/verify (HMAC-SHA256)"]
    RazorpayWebhook["Async POST /api/webhooks/razorpay"] --> VerifyAPI
    VerifyAPI -->|"Valid Signature"| MarkPaid["Atomic markLeadPaid() -> status: 'New Request', paymentStatus: 'paid'"]
    MarkPaid --> NotifyPay["Customer Receipt Email + Sales Bell & Email"]
    NotifyPay --> ObPath{"Onboarding Channel"}
    ObPath -->|"Sales Token Link"| ObPage["/onboarding/[token] -> 5-Attempt Phone Gate -> Cookie"]
    ObPath -->|"User Dashboard"| UserOb["/user/onboarding"]
    ObPath -->|"Sales Fill"| SalesFill["POST /api/sales/leads/[id]/onboarding/fill"]
    ObPage --> SubmitKYC["POST Aadhaar ZIP + Share Code + Profile + Consent"]
    UserOb --> SubmitKYC
    SalesFill --> SubmitKYC
    SubmitKYC --> AadhaarPipe["verifyAndExtractAadhaarOffline (90d check, Name/DOB match, XMLDSig if flag true)"]
    AadhaarPipe --> MatchKey["HMAC-SHA256 lookupKeyHash -> evaluateCustomerMatch()"]
    MatchKey -->|"Success"| SaveCust["Upload Private Blob -> files, customers, update leads.onboardingStatus: 'complete'"]
```

---

## 4. Main Package Enrollment, Trial Rotation, Sessions & Refund Flow

```mermaid
flowchart TD
    PaidMain["Main Package Lead (onboardingStatus: 'complete', matchStatus != 'possible')"] --> StartEn["POST /api/sales/leads/[id]/enrollment"]
    StartEn -->|"customerType: returning"| DirectActive["Enrollment Status: 'Active' (Direct Start)"]
    StartEn -->|"customerType: new"| TrialStart["Enrollment Status: 'Trial' (maxAttempts: 3)"]

    TrialStart --> SchedIntro["POST /api/sales/enrollments/[id]/sessions (kind: 'intro', Customer Slot Required)"]
    SchedIntro --> IntroBook["Insert demoBookings + Attempt in enrollments + lead 'Intro Scheduled'"]
    IntroBook --> TrainerIntro["Trainer /trainer/sessions -> Accept / Decline / Reschedule -> Completed"]
    TrainerIntro -->|"Trainer Declined / No Show / Cancelled"| FreeAttempt["Attempt NOT Consumed -> Lead 'Availability Check'"]
    TrainerIntro -->|"Completed"| SalesVerdict["Sales Feedback: PATCH /api/sales/enrollments/[id]"]
    SalesVerdict -->|"Customer Approved"| ActivePkg["Enrollment 'Active', Lead 'Package Active', Notify Trainer & Customer"]
    SalesVerdict -->|"Rejected (Attempt 1 or 2)"| NextTrainer["Lead 'Trainer Change', Hide Rejected Trainer"]
    NextTrainer --> SchedIntro
    SalesVerdict -->|"Rejected (Attempt 3)"| RefundRev["Enrollment & Lead -> 'Refund Review', Notify Admin"]

    DirectActive --> SchedPkg["POST /api/sales/enrollments/[id]/sessions (kind: 'package-session', Free Slot)"]
    ActivePkg --> SchedPkg
    SchedPkg --> SessionDone["Trainer Marks 'Completed' -> syncAfterBookingChange"]
    SessionDone --> Payout["Increment sessionsUsed + createSessionPayoutIfEligible() in payouts"]
    Payout -->|"sessionsUsed == sessionsTotal"| CompletePkg["Enrollment & Lead -> 'Completed'"]

    RefundRev --> AdminRefund["Admin /admin/refunds -> POST /api/admin/refunds/[id]"]
    AdminRefund -->|"Action: Reopen Trial"| Reopen["Add 1-3 extraAttempts -> Status back to 'Trial'"]
    AdminRefund -->|"Action: Refund"| LockProc["2-Phase Lock: refund.status = 'Processing'"]
    LockProc --> RzpRefund["Razorpay payments.refund()"]
    RzpRefund -->|"Gateway Failure"| KeepReview["Revert to 'Refund Review' (Retry Allowed)"]
    RzpRefund -->|"Success"| DoneRefund["Enrollment & Lead -> 'Refunded', Notify Customer & Admin"]
```

---

## 5. Booking Status & Trainer Reschedule Loop (Demo & Intro)

```mermaid
flowchart TD
    BookCreate["Sales Assigns Trainer -> demoBookings status: 'Waiting for Trainer'"] --> TrainerAction{"Trainer Action (/api/trainer/demo-bookings/[id])"}
    TrainerAction -->|"Accept"| Confirmed["Status: 'Confirmed' (Partial Unique Slot Index Guard) -> Lead Confirmed"]
    TrainerAction -->|"Decline"| Declined["Status: 'Declined by Trainer' -> Lead 'Availability Check' + Notify Sales"]
    TrainerAction -->|"Propose Reschedule (Other Customer Slots)"| Rescheduled["Status: 'Rescheduled' + proposedDate/Time -> Notify Sales"]
    Rescheduled --> SalesApprove["Sales /sales/demo-bookings (Customer Confirmed Checkbox) -> PATCH approve-reschedule"]
    SalesApprove --> Confirmed
    Confirmed --> SessionTime{"Session Start Time Reached (IST)?"}
    SessionTime -->|"Yes"| Outcome["Trainer/Sales Marks 'Completed' or 'No Show' -> pipelineSync + Payout"]
```

---

## 6. Trainer Recruitment, Onboarding & Compliance Cron Flow

```mermaid
flowchart TD
    Apply["Public /become-trainer -> POST /api/trainer-application (RL + Turnstile + Private Resume/Certs)"] --> VerifyEmail["Email Link -> GET /api/trainer-application/verify"]
    VerifyEmail --> AdminPipe["Admin /admin/applications/[id] -> Shortlist -> Interview -> Pass"]
    AdminPipe --> Invite["POST .../invite -> Create/Upgrade users + trainerProfiles + 72h Set-Password Link"]
    Invite --> SetPwd["/set-password -> POST /api/auth/set-password -> bcrypt Password + Stage 'onboarding'"]
    SetPwd --> ObDocs["/trainer/onboarding -> Upload Aadhaar ZIP, Live Selfie, Certificates, Consent, Police"]
    ObDocs --> AdminVerify["Admin /admin/trainers/[userId] -> Approve Identity & Police (6-Month Expiry)"]
    AdminVerify --> GoLive["Trainer /trainer/profile -> POST .../toggle-listing -> Admin Approves Listing Request"]
    Cron["Daily Vercel Cron: GET /api/cron/trainer-compliance"] --> CronCheck["Check 30d Police Deadline + 6m Expiry Window"]
    CronCheck -->|"Day 30 Police Overdue"| AutoStrike["Issue 'police_overdue' Strike -> Auto-Suspend & Delist Trainer"]
```
