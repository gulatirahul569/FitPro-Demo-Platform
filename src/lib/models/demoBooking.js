import { getDb } from "@/lib/db";
import { randomBytes } from "crypto";

export const DEMO_BOOKING_STATUSES = [
  "Waiting for Customer",
  "Waiting for Trainer",
  "Pending Payment",
  "Confirmed",
  "Completed",
  "Cancelled",
  "No Show",
  "Rescheduled",
  "Declined by Trainer",
];
export const CONFIRMED_STATUSES = ["Confirmed", "Completed"];

// "demo"            = the one-session demo package
// "intro"           = trial session of a main package (one per trainer attempt)
// "package-session" = a regular session of an active main package
export const DEMO_BOOKING_KINDS = ["demo", "intro", "package-session"];

// Payment is taken once, on the lead. A booking only records what the lead says:
// "Paid"         = the lead's online payment was confirmed
// "Not Required" = older lead without online payment (nothing to collect here)
// The money itself (amount, refunds) is always read from the lead, never summed
// from bookings, so a package is never counted once per session.
export const DEMO_PAYMENT_STATUSES = ["Paid", "Not Required"];

// A lead may only have ONE of these demo bookings at a time (double-click safe).
// Cancelled, Declined by Trainer and No Show free the lead for a new booking.
const ACTIVE_DEMO_STATUSES = [
  "Waiting for Customer",
  "Waiting for Trainer",
  "Pending Payment",
  "Confirmed",
  "Rescheduled",
  "Completed",
];

// True when a write failed because the trainer already has a Confirmed/Completed
// booking at that date and time (the unique slot index below).
export function isSlotClashError(error) {
  return (
    error?.code === 11000 &&
    (/uniq_trainer_slot/.test(String(error?.message || "")) ||
      error?.keyPattern?.trainerId !== undefined)
  );
}

function generateBookingId() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();

  return `DB-${yy}${mm}${dd}-${rand}`;
}

const plain = (doc) =>
  doc ? JSON.parse(JSON.stringify(doc)) : null;

let indexesReady = false;

async function ensureIndexes(db) {
  if (indexesReady) return;

  // Set first: a failed index must not be retried on every request.
  indexesReady = true;

  const col = db.collection("demoBookings");

  try {
    await col.createIndex({ bookingId: 1 }, { unique: true });
    await col.createIndex({ leadId: 1 });
    await col.createIndex({ trainerId: 1, date: 1, time: 1 });
    await col.createIndex({ date: 1, time: 1 });
    await col.createIndex({ status: 1, date: 1 });
    await col.createIndex({ enrollmentId: 1 }, { sparse: true });
  } catch (error) {
    console.error("Demo booking index creation failed:", error);
  }

  // Database-level protection against double booking: a trainer can have only one
  // Confirmed booking, and only one Completed booking, per date and time. The app
  // checks first (friendly message); this stops two simultaneous requests.
  //
  // status is part of the key (and the filter is plain equality) so these never clash
  // with the normal trainerId/date/time index above and work on every MongoDB version.
  //
  // If the database already holds duplicates, creation fails. That is logged and the
  // app keeps working with the checks in the code; fix the duplicates and redeploy.
  for (const status of CONFIRMED_STATUSES) {
    try {
      await col.createIndex(
        { trainerId: 1, date: 1, time: 1, status: 1 },
        {
          unique: true,
          partialFilterExpression: { status },
          name: `uniq_trainer_slot_${status.toLowerCase()}`,
        }
      );
    } catch (error) {
      console.error(
        `Unique trainer slot index (${status}) could not be created. ` +
          "Check demoBookings for duplicate trainer/date/time rows.",
        error
      );
    }
  }
}

export async function createDemoBooking(data) {
  const kind = data.kind || "demo";

  if (!DEMO_BOOKING_KINDS.includes(kind)) {
    throw new Error("Invalid booking kind");
  }

  // Intro and package sessions belong to a main-package enrollment.
  if (kind !== "demo" && !data.enrollmentId) {
    throw new Error("ENROLLMENT_REQUIRED");
  }

  const db = await getDb();
  await ensureIndexes(db);

  const col = db.collection("demoBookings");
  const now = new Date();

  // One live demo booking per lead (stops accidental double creation).
  if (kind === "demo" && data.leadId) {
    const existing = await col.findOne(
      { leadId: data.leadId, kind: { $in: ["demo", null] }, status: { $in: ACTIVE_DEMO_STATUSES } },
      { projection: { bookingId: 1 } }
    );

    if (existing) {
      const error = new Error("DEMO_ALREADY_EXISTS");
      error.bookingId = existing.bookingId;
      throw error;
    }
  }

  // Prevent one trainer from having two active demos at the same slot.
  const clash = await col.findOne({
    trainerId: data.trainerId,
    date: data.date,
    time: data.time,
    status: { $in: CONFIRMED_STATUSES },
  });

  if (clash) {
    throw new Error("TRAINER_ALREADY_BOOKED");
  }

  const paymentStatus = DEMO_PAYMENT_STATUSES.includes(data.paymentStatus)
    ? data.paymentStatus
    : "Not Required";

  for (let attempt = 0; attempt < 3; attempt++) {
    const bookingId = generateBookingId();

    try {
      await col.insertOne({
        bookingId,
        leadId: data.leadId,
        kind,
        enrollmentId: data.enrollmentId || null,
        attemptNumber: data.attemptNumber || null,

        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerEmail: data.customerEmail,
        address: data.address,
        pinCode: data.pinCode,
        goal: data.goal,

        trainerId: data.trainerId,
        trainerName: data.trainerName,

        date: data.date,
        time: data.time,

        status: data.status || "Waiting for Customer",
        paymentStatus,
        amount: Number(data.amount || 0),

        notes: data.notes || "",
        createdBy: data.createdBy,
        createdByName: data.createdByName,

        history: [
          {
            status: data.status || "Waiting for Customer",
            at: now,
            by: data.createdByName || "Sales",
          },
        ],

        createdAt: now,
        updatedAt: now,
      });

      return { bookingId };
    } catch (error) {
      // Two requests took the same slot at the same moment.
      if (isSlotClashError(error)) {
        throw new Error("TRAINER_ALREADY_BOOKED");
      }

      // Same random booking id twice (very unlikely): try a new one.
      if (error?.code === 11000 && attempt < 2) continue;

      throw error;
    }
  }
}

export async function listDemoBookings({
  status = "",
  date = "",
  q = "",
  limit = 100,
} = {}) {
  const db = await getDb();
  await ensureIndexes(db);

  const filter = {};

  if (status) filter.status = status;
  if (date) filter.date = date;

  const term = q.trim().slice(0, 60);

  if (term) {
    const rx = new RegExp(
      term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );

    filter.$or = [
      { bookingId: rx },
      { leadId: rx },
      { customerName: rx },
      { customerPhone: rx },
      { trainerName: rx },
    ];
  }

  const bookings = await db
    .collection("demoBookings")
    .find(filter)
    .sort({ date: 1, time: 1 })
    .limit(limit)
    .toArray();

  return plain(bookings);
}

export async function listBookingsForEnrollment(enrollmentId) {
  const db = await getDb();
  await ensureIndexes(db);

  return plain(
    await db
      .collection("demoBookings")
      .find({ enrollmentId })
      .sort({ date: 1, time: 1 })
      .toArray()
  );
}

export async function getDemoBookingByBookingId(bookingId) {
  const db = await getDb();
  await ensureIndexes(db);

  return plain(
    await db.collection("demoBookings").findOne({ bookingId })
  );
}

// expectedFrom (optional): only change the booking if it is still in that status, so
// two people acting at the same moment cannot both apply a change. Returns null when
// the booking does not exist or is no longer in that status.
export async function updateDemoBookingStatus(
  bookingId,
  status,
  by,
  byName,
  expectedFrom = null
) {
  if (!DEMO_BOOKING_STATUSES.includes(status)) {
    throw new Error("Invalid status");
  }

  // Rescheduled needs a proposed slot, so it must go through the trainer reschedule route.
  if (status === "Rescheduled") {
    throw new Error("Use the trainer reschedule flow to set Rescheduled.");
  }

  const db = await getDb();
  const now = new Date();

  const result = await db
    .collection("demoBookings")
    .findOneAndUpdate(
      expectedFrom ? { bookingId, status: expectedFrom } : { bookingId },
      {
        $set: {
          status,
          updatedAt: now,
        },
        $unset: {
          proposedDate: "",
          proposedTime: "",
        },
        $push: {
          history: {
            status,
            at: now,
            by: byName || by || "Sales",
          },
        },
      },
      { returnDocument: "after" }
    );

  return plain(result);
}
export async function getDemoBookingStats() {
  const db = await getDb();
  await ensureIndexes(db);

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

  const [
    total,
    todaysDemos,
    pendingPayment,
    confirmed,
    completed,
  ] = await Promise.all([
    db.collection("demoBookings").countDocuments({}),
    db.collection("demoBookings").countDocuments({
      date: today,
      status: { $in: [...CONFIRMED_STATUSES, "Pending Payment"] },
    }),
    db.collection("demoBookings").countDocuments({
      status: "Pending Payment",
    }),
    db.collection("demoBookings").countDocuments({
      status: "Confirmed",
    }),
    db.collection("demoBookings").countDocuments({
      status: "Completed",
    }),
  ]);

  return {
    total,
    todaysDemos,
    pendingPayment,
    confirmed,
    completed,
  };
}