export const FEATURES = {
  publicTrainerDirectory: true, // /trainers
  publicVideoLibrary: false,     // /videos
  gyms: false,                   // /gyms and gym-owner area
  becomeTrainer: false,          // /become-trainer
  homeCategories: false,         // Categories section on the home page

  // Customers booking a trainer directly (old user -> trainer "bookings" system).
  // OFF for now: every session is booked through the demo form and handled by
  // Sales (leads -> demo bookings -> enrollments). Turn on in a later phase.
  directBooking: false,
};