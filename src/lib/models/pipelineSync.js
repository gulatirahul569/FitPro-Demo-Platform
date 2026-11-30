import { getLeadByLeadId, setLeadStatusSystem } from "@/lib/models/lead";
import { endTrialAttempt, recordSessionUsed } from "@/lib/models/enrollment";
import { isRuleError } from "@/lib/enrollmentRules";
import { notifyBookingChange } from "@/lib/notifications";
import {
  leadStatusForBooking,
  attemptStatusForBooking,
  shouldUpdateLeadStatus,
} from "@/lib/pipelineRules";

// Call this AFTER a demo booking was created or its status changed (by sales, the
// trainer, or the reschedule approval). It keeps everything else in step:
//
//   - the LEAD status           (Demo Pending, Demo Confirmed, Awaiting Feedback, ...)
//   - the trainer ATTEMPT       (intro bookings: declined / no-show / cancelled free the
//                                attempt without counting against the customer)
//   - the package SESSIONS used (package-session bookings: counted once, on Completed)
//
// These are separate writes, not a transaction (same as the rest of the app), so each
// step is isolated and a failure becomes a warning for the screen instead of an error
// for a change that already happened.
//
// `booking` is the booking AFTER the change. `previousStatus` is null for a new booking.
export async function syncAfterBookingChange({
  booking,
  previousStatus = null,
  by,
  byName,
}) {
  const warnings = [];
  const kind = booking.kind || "demo";
  const status = booking.status;
  const actor = byName || by || "system";

  // 1. Intro booking ended without a verdict: free the trainer attempt.
  const attemptStatus = attemptStatusForBooking(status);

  if (kind === "intro" && booking.enrollmentId && attemptStatus) {
    try {
      await endTrialAttempt(booking.enrollmentId, {
        bookingId: booking.bookingId,
        status: attemptStatus,
        reason: `Booking marked ${status}.`,
        by,
        byName,
      });
    } catch (error) {
      // Already ended, or the customer already gave a verdict: nothing to undo.
      const harmless = ["ATTEMPT_NOT_OPEN", "ATTEMPT_NOT_FOUND", "NOT_IN_TRIAL"];

      if (!(isRuleError(error) && harmless.includes(error.code))) {
        console.error("Attempt sync failed:", { bookingId: booking.bookingId, error });
        warnings.push("The trainer attempt could not be updated. Please review the package.");
      }
    }
  }

  // 2. Regular package session finished: count it once.
  if (
    kind === "package-session" &&
    booking.enrollmentId &&
    status === "Completed" &&
    previousStatus !== "Completed"
  ) {
    try {
      await recordSessionUsed(booking.enrollmentId, { by, byName });
    } catch (error) {
      if (!isRuleError(error) || error.code === "ENROLLMENT_CONFLICT") {
        console.error("Session count sync failed:", { bookingId: booking.bookingId, error });
      }

      warnings.push("The completed session could not be counted on the package. Please review it.");
    }
  }

  // 3. Lead pipeline status.
  const nextLeadStatus = leadStatusForBooking(kind, status);

  if (booking.leadId && nextLeadStatus) {
    try {
      const lead = await getLeadByLeadId(booking.leadId);

      if (!lead) {
        warnings.push("The related lead was not found.");
      } else if (shouldUpdateLeadStatus(lead.status, nextLeadStatus)) {
        await setLeadStatusSystem(booking.leadId, nextLeadStatus, actor, {
          action: `booking-${status.toLowerCase().replace(/\s+/g, "-")}`,
          enrollmentId: booking.enrollmentId || "",
          bookingId: booking.bookingId,
        });
      }
    } catch (error) {
      console.error("Lead status sync failed:", { bookingId: booking.bookingId, error });
      warnings.push("The lead status could not be synced. Please review the lead.");
    }
  }

  // 4. Tell the people involved. Never throws and never blocks the change.
  if (previousStatus !== status) {
    await notifyBookingChange({ booking, previousStatus });
  }

  return warnings.join(" ");
}
