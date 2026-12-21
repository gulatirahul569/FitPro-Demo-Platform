export const FEATURES = {
  publicTrainerDirectory: true, // /trainers
  publicVideoLibrary: true,     // /videos
  gyms: false,                   // /gyms and gym-owner area
  becomeTrainer: true,           // /become-trainer (public recruitment pipeline)
  homeCategories: true,         // Categories section on the home page

  // Customers booking a trainer directly (old user -> trainer "bookings" system).
  // OFF for now: every session is booked through the demo form and handled by
  // Sales (leads -> demo bookings -> enrollments). Turn on in a later phase.
  directBooking: false,

  // Phase 1+ feature flags:
  customerOnboarding: true,     // Customer onboarding link, hidden ID & gate
  customerAadhaarKyc: false,    // Ask customers for Aadhaar offline e-KYC during onboarding
  customerPackagePage: true,    // "My Package" page for signed-in customers (verified email only)
  trainerVerification: false,    // Trainer recruitment pipeline, doc verification, strikes & eligibility
  aadhaarSignatureCheck: false,   // Verify UIDAI XML digital signature with bundled cert (false = manual review)

};
















