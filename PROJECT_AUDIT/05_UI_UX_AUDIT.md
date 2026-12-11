# 05 — UI/UX Audit Report

This UI/UX audit combines **exhaustive component inspection** (ESLint `src/`, Tailwind tokens, component wiring) with **live browser verification** on `http://localhost:3005` across Desktop (`1280x800`), Tablet (`768x1024`), and Mobile (`390x844`).

---

## 1. Design System & Styling Consistency

- **Brand Palette (`src/app/globals.css`):** Ink `#1a1a1a`, Muted Ink `#525252`, Surface `#ffffff`, Muted Surface `#f5f5f5`, Brand Wellness Green `#86bb27` (`wellness-dark: #6a941e`, `wellness-light: #e8f5d0`, `wellness-lighter: #f3fbe8`).
- **Confirmed CSS Token Bug (`text-wellnessLight`):** `@theme` defines `--color-wellness-light` (`text-wellness-light`), yet `src/app/packages/page.js` (lines 63, 123, 129), `src/app/contact/page.js` (10 occurrences), `src/components/packages/PackageCard.jsx:66`, and `src/components/trainers/TrainerCard.jsx:52,89,95` use **`text-wellnessLight`** (camelCase), which resolves to no CSS rule and falls back to inherited text color.
- **Branding Inconsistency:** `src/app/user/layout.js:62-63` and `src/app/gym-owner/layout.js` still render `"FITPRO"` instead of `"KP WELLORA"`, and `src/components/home/FinalCta.jsx:10` contains a stray `.` in `className`.

---

## 2. Live Browser Findings (Desktop `1280x800`, Tablet `768x1024`, Mobile `390x844`)

### 2.1 Navigation & Chrome (`Navbar.jsx`, `Bottomnav.jsx`, `WhatsAppButton.jsx`)
1. **Scrolled Sticky Navbar Clipping & Wrapping (`Desktop 1280x800` & `Tablet 768x1024` — FAIL):**
   - Verified live on `/` and `/about`: when scrolled down (`isScrolledStyle`), `<header>` in `Navbar.jsx` shrinks/renders at `847.2px` wide, causing `"BMI Calculator"` to wrap onto 2 lines, `"Videos"` to overlap `"Login"`, and `"Book a Demo"` CTA (`x: 827.66`) to be clipped at the right edge.
2. **Tablet `768x1024` Fixed Header Overlaps `<h1>` (`-41px` gap — FAIL):**
   - Verified live on `/faq`, `/privacy`, `/terms`, `/cookies`: `Navbar` stays `fixed` (`hidden md:block`, bottom `y=73px`), while `<main className="pt-8 lg:pt-24">` only adds `pt-8` (`32px`) below `lg`, pushing `<h1>` behind the sticky navbar (`gapPx = -41px`).
3. **No Mobile Top Menu for Tertiary Pages (`Bottomnav.jsx`):**
   - On `< 768px`, `Navbar` hides (`hidden md:block`) and `BottomNav` shows `Home`, `BMI Calc`, `Book Demo`, `Packages`, `Login/Dashboard` (`5` tabs). Because `tabs.length === 5`, `optionalTabs` (`/trainers`, `/videos`) never appear for guests or `user`s, and `aboutTab` is dead code. Missing fallback role leaves `/${role}/dashboard` -> `/undefined/dashboard`.
4. **Duplicate Desktop Headers in `/user/*` (`user/layout.js` + `Navbar.jsx`):**
   - Desktop renders both the horizontal top `Navbar` and the full-height sticky `UserLayout` sidebar. Desktop sidebars across `/user`, `/admin`, `/sales`, `/trainer`, `/gym-owner` hide `Logout` (`lg:hidden`).
5. **WhatsApp Button Visibility (`WhatsAppButton.jsx`):**
   - `HIDE_ON = ["/admin", "/sales", "/dashboard", "/login"]` checks `pathname.startsWith(...)` — `/dashboard` does not match `/user/dashboard`, `/trainer/dashboard`, or `/gym-owner/dashboard`, nor `/register`, `/set-password`, `/onboarding/*`. On mobile `/about`, the Back-to-top FAB overlaps the right edge of CTA buttons.

### 2.2 Public Storefront Pages
- **`/` (Home — FAIL):**
  - **#how-it-works overlap (`1280x800`):** The iPhone 16 mockup (`HowItWorks.jsx`) is oversized/clipped on the left and overlaps cards `01`/`02`; step card thumbnails obscure `"01 Choose a package"` / `"02 Request a demo"` headings.
  - **WhyChooseUs (`1280x800`):** Right-side card image rendered as a gray gradient placeholder while `"Confirmed with you first"` overlay badge covers the heading.
  - **Scroll blank region:** Around `y=2600`, a full viewport band rendered blank gray during scroll (`Reveal` `opacity: 0` / lazy media timing); `25–26` of `32` `<img>` tags had empty `src=""` on initial check.
  - **Mobile contrast (`390x844`):** Hero typography over busy background photos and light-gray card subtitles in `#how-it-works` suffer low contrast.
  - **YouTube embeds (`HowItWorks` & `WhatWeDo`):** Cross-origin iframes show dark frames until interaction / fail when third-party cookies/iframes are blocked.
- **`/about` — MIXED:**
  - Laptop mockup stacks cleanly above steps on mobile (`390x844`).
  - `AboutFinalCta.jsx:35` mixes `text-white bg-clip-text text-transparent` with no gradient utility (`text-transparent` is fragilely overridden by `text-white` in CSS cascade).
- **`/packages` — FAIL (Contrast):**
  - Packages load cleanly with working links to `/book-demo?package=...`, but `"1 Session"` badge and mobile hero `"FIND YOUR FIT"` eyebrow fail contrast against dark backgrounds; `text-wellnessLight` invalid; 1 `<img>` missing `alt` (`packages/page.js:47` JSX a11y warning).
- **`/trainers` & `/videos` — FAIL (UI Controls & Contrast):**
  - Native `<select>` dropdowns render **double arrows (`▼ ▼`)** (missing `appearance-none` alongside custom SVG chevron) on both Desktop and Mobile.
  - `/videos` mobile hero text & buttons suffer very low contrast over the hero banner.
  - Both index pages had `GET /api/*/public` log `net::ERR_ABORTED` during transition checks (`useEffect` abort/re-render) and show empty skeletons never (`showSkeleton` blocked by static fallback arrays).
- **`/gyms` — FAIL (Duplicate Clear Icon & Mobile Blank Fold):**
  - Search `<input type="search">` displays **double `× ×` icons** (browser native search clear button + custom clear button).
  - Mobile (`390x844`) opens onto a blank white top viewport until scrolling triggers `<Reveal>` animation.
- **`/contact`, `/faq`, `/privacy`, `/terms`, `/cookies` — FAIL:**
  - `/contact` prints placeholder `"example, panchkula"` and reveals `"DON'T HESITATE TO ASK A QUESTION"` starting at `opacity: 0` above the fold until scroll.
  - `/privacy`, `/terms`, `/cookies` display placeholder email **`support@kpwellora.example`**.
- **`/bmi-calculator`, `/book-demo`, `/become-trainer`, `/login`, `/register` — Functional / Layout PASS:**
  - Zero horizontal overflow (`<= 0.4px`), responsive single-column mobile forms, working password show/hide toggles, live BMI gauge & sliders work smoothly. (`/become-trainer` mixes browser `required` tooltips with JS validation; `/register` password hint says `6` chars while API needs `8`).

---

## 3. Portal UI/UX, Forms, Modals, States & Accessibility

| Module / Component | Finding Type | Verified Details |
|---|---|---|
| `/admin/videos` & `/admin/videos/[trainerId]` | Modal & Video Review | Video modal opens cleanly; `alert()` used on error instead of inline error banner. |
| `/admin/dashboard` | Visual Bug | All recent booking status pills fall through to red (`bg-red-50 text-red-700`) because code matches lowercase `"pending"`/`"confirmed"`/`"completed"` against Title Case `DEMO_BOOKING_STATUSES`; uses undefined `${stat.hoverIconColor}`. |
| `/admin/layout.js` | Navigation State | Exact `pathname === item.href` fails to highlight active tab on nested `[id]` / `new` / `[slug]` pages; `/admin/gyms` shown despite `gyms: false`; button in `UsersTable` labeled `"Create Sales Account"` opens a 5-role modal. |
| `/admin/customers/[id]` (`CustomerOverrideActions`) | Silent Error | Missing `catch` block in submit handlers silently swallows network errors. |
| `/trainer/videos` (`page.js` vs `VideosManager.jsx`) | **Broken Core UI** | `VideosManager.jsx` is never rendered; trainers have **no Upload / Make Demo / Delete UI**, empty state links back to `/trainer/dashboard` (circular loop), and clicking pending/rejected video cards hits 404. |
| `/trainer/sessions` (`page.js`) | **Missing Data UI** | `needs_response` tab checks `"Reschedule Requested"` instead of `"Rescheduled"`, hiding rescheduled sessions; `TrainerShell` links to redirect `/trainer/demo-bookings`, leaving no highlighted sidebar item. |
| `/trainer/clients` (`ClientsList.jsx`) | **Dead UI Button** | Orphaned `ClientsList.jsx:145` renders `<MoreVertical />` `<button>` with no `onClick` handler or menu. |
| `/trainer/earnings` (`EarningsClient.jsx`) | Silent Error | `.catch(() => setPayouts([]))` displays `₹0` / `No payout records.` without error message even on `401` (when accessed by `admin`). |
| `/trainer/profile` (`ProfileEditForm.jsx`) | Missing Field | `*` required markers lack HTML/client validation; omits `price` field needed by `"Go Live"` (`toggle-listing`); fetches/displays Gym selector despite `gyms: false`. |
| `/user/training` (`page.js`) | Broken Styling | `statusConfig.pending` sets `"bg-white text-white border-white"` (invisible text); invalid `transition-width` + conflicting `bg-black bg-green-500` classes. |
| `/user/onboarding` (`page.js`) | Form Prefill Bug | Missing `key={activeLead.leadId}` on `CustomerOnboardingForm` prevents prefill reset when switching pending leads. |
| `/gym-owner/profile` (`GymProfileSection.jsx`) | Stale UI | `onSaved` closes edit mode without `router.refresh()`, hiding updated gym fields until manual reload. |
| ESLint Accessibility & React Issues (`src/`) | **11 Errors, 33 Warnings** | `react/no-unescaped-entities` (`become-trainer`, `ClientsList`, `VideosManager`, `user/bookings`, `user/training`); `react-hooks/immutability` (`ScheduleClient.jsx`, `Testimonials.jsx`); `react-hooks/refs` (`FeaturedTrainers.jsx`); `react-hooks/set-state-in-effect` (`BookingModal.jsx`); `jsx-a11y/alt-text` (`packages/page.js:47`); 30+ `@next/next/no-img-element` warnings. |
