import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import {
  updateDemoBookingStatus,
  getDemoBookingByBookingId,
  isSlotClashError,
} from "@/lib/models/demoBooking";
import { syncAfterBookingChange } from "@/lib/models/pipelineSync";
import { checkSalesBookingMove, parseSlotIST } from "@/lib/pipelineRules";

function errorResponse(error, status = 400) {
  return NextResponse.json({ error }, { status });
}

function parseProposedSlot(date, time) {
  if (
    typeof date !== "string" ||
    typeof time !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  ) {
    return null;
  }

  const calendarDate = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !== date
  ) {
    return null;
  }

  // Booking times are interpreted in Asia/Kolkata.
  const slot = new Date(`${date}T${time}:00+05:30`);

  return Number.isNaN(slot.getTime()) ? null : slot;
}

export async function PATCH(request, { params }) {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) {
    return errorResponse("Unauthorized.", 401);
  }

  if (!["sales", "admin"].includes(user.role)) {
    return errorResponse("You cannot manage demo bookings.", 403);
  }

  const { id } = await params;

  let body;

  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request.");
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return errorResponse("Invalid request.");
  }

  try {
    if (body.action === "approve-reschedule") {
      if (body.customerConfirmed !== true) {
        return errorResponse(
          "Confirm that the customer agreed to the proposed time."
        );
      }

      const db = await getDb();
      const col = db.collection("demoBookings");

      const booking = await col.findOne({ bookingId: id });

      if (!booking) {
        return errorResponse("Booking not found.", 404);
      }

      if (booking.status !== "Rescheduled") {
        return errorResponse(
          "This booking no longer has a pending reschedule request.",
          409
        );
      }

      if (
        typeof booking.trainerId !== "string" ||
        !booking.trainerId.trim()
      ) {
        return errorResponse(
          "This booking has no valid trainer assignment.",
          409
        );
      }

      // Reject approval from a stale browser view.
      if (
        body.proposedDate !== booking.proposedDate ||
        body.proposedTime !== booking.proposedTime
      ) {
        return errorResponse(
          "The proposal changed. Refresh and review the new time.",
          409
        );
      }

      const proposedSlot = parseProposedSlot(
        booking.proposedDate,
        booking.proposedTime
      );

      if (!proposedSlot) {
        return errorResponse(
          "A valid proposed date and time are missing. Ask the trainer for a new proposal."
        );
      }

      if (proposedSlot.getTime() <= Date.now()) {
        return errorResponse(
          "The proposed time has passed. Ask the trainer for a new proposal."
        );
      }

      const clash = await col.findOne({
        bookingId: { $ne: id },
        trainerId: booking.trainerId,
        date: booking.proposedDate,
        time: booking.proposedTime,
        status: { $in: ["Confirmed", "Completed"] },
      });

      if (clash) {
        return errorResponse(
          "The trainer already has a confirmed demo at this time.",
          409
        );
      }

      const now = new Date();

      const updatedBooking = await col.findOneAndUpdate(
        {
          bookingId: id,
          trainerId: booking.trainerId,
          status: "Rescheduled",
          proposedDate: booking.proposedDate,
          proposedTime: booking.proposedTime,
          updatedAt: booking.updatedAt,
        },
        {
          $set: {
            date: booking.proposedDate,
            time: booking.proposedTime,
            status: "Confirmed",
            rescheduleApprovedAt: now,
            rescheduleApprovedBy: user.id,
            rescheduleApprovedByName: user.name || user.id,
            updatedAt: now,
          },
          $unset: {
            proposedDate: "",
            proposedTime: "",
          },
          $push: {
            history: {
              action: "approve-reschedule",
              status: "Confirmed",
              previousDate: booking.date,
              previousTime: booking.time,
              date: booking.proposedDate,
              time: booking.proposedTime,
              customerConfirmed: true,
              at: now,
              by: user.name || user.id,
            },
          },
        },
        { returnDocument: "after" }
      );

      if (!updatedBooking) {
        return errorResponse(
          "The booking changed during approval. Refresh and try again.",
          409
        );
      }

      // Lead / attempt updates are separate writes, not a multi-document transaction.
      const warning = await syncAfterBookingChange({
        booking: updatedBooking,
        previousStatus: "Rescheduled",
        by: user.id,
        byName: user.name,
      });

      return NextResponse.json({
        booking: JSON.parse(JSON.stringify(updatedBooking)),
        warning,
      });
    }

    // Preserve the existing status-update action.
    if (body.action === "status") {
      // Avoid bypassing approval by changing only the status.
      if (
        body.status === "Confirmed" ||
        body.status === "Rescheduled"
      ) {
        return errorResponse(
          "Use the dedicated confirmation or reschedule workflow."
        );
      }

      const before = await getDemoBookingByBookingId(id);

      if (!before) {
        return errorResponse("Booking not found.", 404);
      }

      const move = checkSalesBookingMove(before.status, body.status, {
        slot: parseSlotIST(before.date, before.time),
        isAdmin: user.role === "admin",
      });

      if (!move.ok) {
        return errorResponse(move.message, 409);
      }

      const booking = await updateDemoBookingStatus(
        id,
        body.status,
        user.id,
        user.name,
        before.status
      );

      if (!booking) {
        return errorResponse(
          "The booking changed. Refresh and try again.",
          409
        );
      }

      const warning = await syncAfterBookingChange({
        booking,
        previousStatus: before.status,
        by: user.id,
        byName: user.name,
      });

      return NextResponse.json({ booking, warning });
    }

    return errorResponse("Unknown action.");
  } catch (error) {
    if (error.message === "Invalid status") {
      return errorResponse("Invalid status.");
    }

    // Two bookings tried to take the same trainer slot at the same moment.
    if (isSlotClashError(error)) {
      return errorResponse(
        "The trainer already has a confirmed demo at this time.",
        409
      );
    }

    console.error("Update demo booking error:", error);

    return errorResponse("Something went wrong.", 500);
  }
}