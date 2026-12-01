import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { isSlotClashError } from "@/lib/models/demoBooking";
import { syncAfterBookingChange } from "@/lib/models/pipelineSync";
import { checkTrainerRescheduleChoice } from "@/lib/preferredSlots";

// The lead pipeline status is not set here: syncAfterBookingChange() works it out from
// the booking's kind (demo or intro) and its new status, so every route agrees.
const WAITING = ["Waiting for Trainer", "Waiting for Customer", "Pending Payment"];

const ALLOWED_ACTIONS = {
  accept: {
    bookingStatus: "Confirmed",
    allowedFrom: WAITING,
  },

  decline: {
    bookingStatus: "Declined by Trainer",
    allowedFrom: WAITING,
  },

  reschedule: {
    bookingStatus: "Rescheduled",
    allowedFrom: [...WAITING, "Confirmed", "Rescheduled"],
  },

  // The session happened.
  complete: {
    bookingStatus: "Completed",
    allowedFrom: ["Confirmed"],
    requiresStarted: true,
  },

  // The customer was not there.
  "no-show": {
    bookingStatus: "No Show",
    allowedFrom: ["Confirmed"],
    requiresStarted: true,
  },
};

function errorResponse(error, status = 400) {
  return NextResponse.json({ error }, { status });
}

function parseSlot(date, time) {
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

  // Booking times use Asia/Kolkata (IST).
  const slot = new Date(`${date}T${time}:00+05:30`);

  return Number.isNaN(slot.getTime()) ? null : slot;
}

export async function PATCH(request, { params }) {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) {
    return errorResponse("Unauthorized.", 401);
  }

  if (!["trainer", "admin"].includes(user.role)) {
    return errorResponse("You cannot update demo bookings.", 403);
  }

  const { id } = await params;

  let body;

  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request.");
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof body.action !== "string" ||
    !Object.prototype.hasOwnProperty.call(
      ALLOWED_ACTIONS,
      body.action
    )
  ) {
    return errorResponse("Unknown action.");
  }

  const action = ALLOWED_ACTIONS[body.action];

  try {
    const db = await getDb();
    const bookings = db.collection("demoBookings");

    const booking = await bookings.findOne({
      bookingId: id,
    });

    if (!booking) {
      return errorResponse("Booking not found.", 404);
    }

    if (
      user.role !== "admin" &&
      booking.trainerId !== user.id
    ) {
      return errorResponse(
        "You cannot update this booking.",
        403
      );
    }

    if (!action.allowedFrom.includes(booking.status)) {
      return errorResponse(
        "This action is not allowed in the booking's current status.",
        409
      );
    }

    if (
      typeof booking.trainerId !== "string" ||
      !booking.trainerId.trim()
    ) {
      return errorResponse(
        "The booking has no valid trainer assignment.",
        409
      );
    }

    const now = new Date();

    const bookedSlot = parseSlot(booking.date, booking.time);

    // Cannot accept a session whose time has already passed.
    if (body.action === "accept" && bookedSlot && bookedSlot.getTime() <= now.getTime()) {
      return errorResponse(
        "This session time has already passed. Ask Sales to arrange a new time.",
        409
      );
    }

    // Cannot mark a session completed / no-show before it has started.
    if (action.requiresStarted && bookedSlot && bookedSlot.getTime() > now.getTime()) {
      return errorResponse(
        "This session has not started yet, so it cannot be marked as done.",
        409
      );
    }

    const updateData = {
      status: action.bookingStatus,
      trainerResponseAt: now,
      updatedAt: now,
    };

    if (body.action === "reschedule") {
      // Demo and intro sessions: only the customer's OTHER preferred times.
      // Package sessions: any future time.
      const lead = await db
        .collection("leads")
        .findOne({ leadId: booking.leadId }, { projection: { slots: 1 } });

      const choice = checkTrainerRescheduleChoice({
        kind: booking.kind,
        currentDate: booking.date,
        currentTime: booking.time,
        slots: lead?.slots,
        date: body.date,
        time: body.time,
        now,
      });

      if (!choice.ok) {
        return errorResponse(choice.message);
      }

      const clash = await bookings.findOne({
        bookingId: { $ne: id },
        trainerId: booking.trainerId,
        date: body.date,
        time: body.time,
        status: { $in: ["Confirmed", "Completed"] },
      });

      if (clash) {
        return errorResponse(
          "You already have a confirmed demo at the proposed time.",
          409
        );
      }

      // Save the proposal without changing the original slot.
      updateData.proposedDate = body.date;
      updateData.proposedTime = body.time;
    }

    if (body.action === "accept") {
      const clash = await bookings.findOne({
        bookingId: { $ne: id },
        trainerId: booking.trainerId,
        date: booking.date,
        time: booking.time,
        status: { $in: ["Confirmed", "Completed"] },
      });

      if (clash) {
        return errorResponse(
          "You already have a confirmed demo at this time.",
          409
        );
      }
    }

    const historyEntry = {
      status: action.bookingStatus,
      action: body.action,
      at: now,
      by: user.name || user.id,
    };

    if (body.action === "reschedule") {
      historyEntry.proposedDate = body.date;
      historyEntry.proposedTime = body.time;
    }

    const update = {
      $set: updateData,
      $push: {
        history: historyEntry,
      },
    };

    // Remove any stale proposal when accepting or declining.
    if (body.action !== "reschedule") {
      update.$unset = {
        proposedDate: "",
        proposedTime: "",
      };
    }

    const result = await bookings.findOneAndUpdate(
      {
        bookingId: id,
        trainerId: booking.trainerId,
        status: booking.status,
        updatedAt: booking.updatedAt,
      },
      update,
      { returnDocument: "after" }
    );

    if (!result) {
      return errorResponse(
        "The booking changed. Refresh and try again.",
        409
      );
    }

    // Booking, lead and package updates are separate writes, so a failure in the
    // follow-up steps comes back as a warning for a change that already happened.
    const warning = await syncAfterBookingChange({
      booking: result,
      previousStatus: booking.status,
      by: user.id,
      byName: user.name,
    });

    return NextResponse.json({
      booking: JSON.parse(JSON.stringify(result)),
      warning,
    });
  } catch (error) {
    // Two bookings tried to take the same trainer slot at the same moment.
    if (isSlotClashError(error)) {
      return errorResponse(
        "You already have a confirmed demo at this time.",
        409
      );
    }

    console.error("Trainer demo booking update failed:", error);

    return errorResponse(
      "Could not update the booking. Please try again.",
      500
    );
  }
}