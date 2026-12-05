import { getTrainerProfile } from "@/lib/models/trainerProfile";
import { getLeadByLeadId } from "@/lib/models/lead";
import {
  createDemoBooking,
  updateDemoBookingStatus,
  getDemoBookingByBookingId,
  listBookingsForEnrollment,
} from "@/lib/models/demoBooking";
import {
  getEnrollmentById,
  startTrialAttempt,
  setEnrollmentTrainer,
} from "@/lib/models/enrollment";
import { RuleError, checkCanStartAttempt } from "@/lib/enrollmentRules";
import { parseSlotIST } from "@/lib/pipelineRules";
import { checkPreferredSlotChoice } from "@/lib/preferredSlots";
import { FEATURES } from "@/lib/features";
import { checkTrainerSelectable } from "@/lib/trainerEligibility";

// Bookings that still hold a place in the package (not finished, not ended).
const LIVE_STATUSES = [
  "Waiting for Customer",
  "Waiting for Trainer",
  "Pending Payment",
  "Confirmed",
  "Rescheduled",
];

// Schedules ONE session for a main-package enrollment:
//   Trial  -> an "intro" session with a new trainer (uses one trainer attempt slot)
//   Active -> a regular "package-session" with the package's trainer
//
// All the checks run BEFORE anything is saved. If the attempt cannot be recorded after
// the booking was created, the booking is cancelled again so nothing is left behind.
export async function scheduleEnrollmentSession({
  enrollmentId,
  trainerId,
  date,
  time,
  notes = "",
  user,
}) {
  const enrollment = await getEnrollmentById(enrollmentId);

  if (!enrollment) throw new RuleError("ENROLLMENT_NOT_FOUND", "Package not found.");

  const lead = await getLeadByLeadId(enrollment.leadId);

  if (!lead) throw new RuleError("LEAD_NOT_FOUND", "The lead for this package was not found.");

  if (lead.paymentStatus === "pending") {
    throw new RuleError("LEAD_NOT_PAID", "This lead has not completed payment yet.");
  }

  const slot = parseSlotIST(date, time);

  if (!slot) throw new RuleError("INVALID_SLOT", "Please select a valid date and time.");

  if (slot.getTime() <= Date.now()) {
    throw new RuleError("SLOT_IN_PAST", "Please select a future date and time.");
  }

  let kind;
  let chosenTrainerId = trainerId;
  let attemptNumber = null;

  if (enrollment.status === "Trial") {
    kind = "intro";

    const check = checkCanStartAttempt(enrollment, chosenTrainerId);

    if (!check.ok) throw new RuleError(check.code, check.message);

    attemptNumber = check.attemptNumber;

    // Intro sessions use the times the customer asked for (package sessions are free).
    const choice = checkPreferredSlotChoice(lead.slots, date, time);

    if (!choice.ok) throw new RuleError("SLOT_NOT_PREFERRED", choice.message);
  } else if (enrollment.status === "Active") {
    kind = "package-session";

    // The package's trainer is fixed once approved; a direct start sets it once.
    chosenTrainerId = enrollment.trainerId || trainerId;

    if (!chosenTrainerId) {
      throw new RuleError("TRAINER_REQUIRED", "Please choose a trainer for this package.");
    }

    const bookings = await listBookingsForEnrollment(enrollmentId);

    const live = bookings.filter(
      (b) => b.kind === "package-session" && LIVE_STATUSES.includes(b.status)
    ).length;

    const remaining = (enrollment.sessionsTotal || 0) - (enrollment.sessionsUsed || 0);

    if (enrollment.sessionsTotal > 0 && live >= remaining) {
      throw new RuleError(
        "ALL_SESSIONS_SCHEDULED",
        "All remaining sessions of this package are already scheduled."
      );
    }
  } else {
    throw new RuleError(
      "NOT_SCHEDULABLE",
      `Sessions cannot be scheduled while the package is ${enrollment.status}.`
    );
  }

  const trainerProfile = await getTrainerProfile(chosenTrainerId);
  const selectable = checkTrainerSelectable(trainerProfile, {
    requireListed: true,
    enforceVerification: FEATURES.trainerVerification,
  });

  if (!selectable.ok) {
    throw new RuleError("TRAINER_NOT_AVAILABLE", selectable.reason || "This trainer is not available.");
  }

  const { bookingId } = await createDemoBooking({
    leadId: lead.leadId,
    kind,
    enrollmentId,
    attemptNumber,

    customerName: lead.name,
    customerPhone: lead.phoneE164 || lead.phone,
    customerEmail: lead.email,
    address: lead.address,
    pinCode: lead.pinCode,
    goal: lead.goal,

    trainerId: chosenTrainerId,
    trainerName: trainerProfile.name,

    date,
    time,

    status: "Waiting for Trainer",
    paymentStatus: lead.paymentStatus === "paid" ? "Paid" : "Not Required",
    amount: 0, // package money lives on the lead

    notes,
    createdBy: user.id,
    createdByName: user.name,
  });

  let warning = "";

  try {
    if (kind === "intro") {
      const saved = await startTrialAttempt(enrollmentId, {
        trainerId: chosenTrainerId,
        trainerName: trainerProfile.name,
        bookingId,
        by: user.id,
        byName: user.name,
      });

      warning = saved.warning;
    } else if (!enrollment.trainerId) {
      const saved = await setEnrollmentTrainer(enrollmentId, {
        trainerId: chosenTrainerId,
        trainerName: trainerProfile.name,
        by: user.id,
        byName: user.name,
      });

      warning = saved.warning;
    }
  } catch (error) {
    // Do not leave a booking behind that the package does not know about.
    try {
      await updateDemoBookingStatus(bookingId, "Cancelled", user.id, user.name);
    } catch (cleanupError) {
      console.error("Could not cancel orphan booking:", { bookingId, cleanupError });
    }

    throw error;
  }

  const booking = await getDemoBookingByBookingId(bookingId);

  return { booking, kind, warning };
}
