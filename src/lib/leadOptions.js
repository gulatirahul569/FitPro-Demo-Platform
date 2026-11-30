export const FITNESS_GOALS = [
  "Weight loss",
  "Muscle gain",
  "General fitness",
  "Flexibility and yoga",
  "Strength and conditioning",
  "Stress relief",
  "Other",
];

// Order here is the order shown in filters and dropdowns.
export const LEAD_STATUSES = [
  "New Request",
  "Contacting",
  "Availability Check",
  "Demo Pending",
  "Pending Payment", // now used for a later payment (e.g. balance / main package), not the demo fee
  "Demo Confirmed",
  "Demo Completed",

  // Main-package "trial first" flow (new customers try up to 3 trainers).
  "Intro Scheduled", // an intro session with a trainer is booked
  "Awaiting Feedback", // intro session done, waiting for the customer's verdict
  "Trainer Change", // customer was not happy, next trainer must be assigned
  "Package Active", // customer approved a trainer (or returning customer): sessions run
  "Refund Review", // all trainer attempts rejected (or refund requested): admin decides
  "Refunded",

  "Converted / Closed",
];

// These statuses mean something financial or are tied to a package enrollment,
// so they are only ever set by the system (enrollment flow), never picked by hand.
export const SYSTEM_LEAD_STATUSES = ["Package Active", "Refund Review", "Refunded"];

// Statuses a sales person may pick in the status dropdown.
// The lead's current status is always included so the dropdown can show it.
export function getSelectableLeadStatuses(current) {
  return LEAD_STATUSES.filter(
    (s) => !SYSTEM_LEAD_STATUSES.includes(s) || s === current
  );
}

// "new"       -> main package starts with a trial (up to 3 trainers)
// "returning" -> main package starts directly, no trial
export const CUSTOMER_TYPES = ["new", "returning"];

// Online payment state, stored separately from the pipeline status.
// "pending" = checkout started but not confirmed (hidden from sales)
// "paid"    = confirmed by Razorpay (verify route or webhook)
// Old leads have no paymentStatus and are treated as visible.
export const PAYMENT_STATUSES = ["pending", "paid"];
