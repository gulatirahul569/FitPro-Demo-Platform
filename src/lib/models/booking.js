import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";

// Shape reference:
// {
//   _id,
//   userId: string,
//   userName: string,
//   userEmail: string,
//   trainerId: string,
//   trainerName: string,
//   type: "demo" | "session",
//   date: string,        // "2026-09-10"
//   time: string,        // "5:00 PM"
//   status: "pending" | "confirmed" | "completed" | "cancelled",
//   createdAt: Date,
//   updatedAt: Date,
// }

export async function createBooking(data) {
  const db = await getDb();

  const result = await db.collection("bookings").insertOne({
    ...data,
    status: "pending",
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  return db.collection("bookings").findOne({ _id: result.insertedId });
}

export async function getBookingsByTrainer(trainerId) {
  const db = await getDb();
  return db
    .collection("bookings")
    .find({ trainerId })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function getBookingsByUser(userId) {
  const db = await getDb();
  return db
    .collection("bookings")
    .find({ userId })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function updateBookingStatus(bookingId, trainerId, status, { isAdmin = false } = {}) {
  if (!ObjectId.isValid(bookingId)) return null;
  const db = await getDb();

  // trainerId check ensures a trainer can only update their OWN bookings —
  // admins can override across bookings when isAdmin is true.
  const filter = isAdmin
    ? { _id: new ObjectId(bookingId) }
    : { _id: new ObjectId(bookingId), trainerId };

  const result = await db.collection("bookings").findOneAndUpdate(
    filter,
    { $set: { status, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  return result;
}

export async function getUniqueClientsForTrainer(trainerId) {
  const db = await getDb();

  const bookings = await db
    .collection("bookings")
    .find({ trainerId })
    .sort({ createdAt: 1 }) // oldest first, so "since" date is accurate
    .toArray();

  const clientsMap = new Map();

  for (const booking of bookings) {
    if (!clientsMap.has(booking.userId)) {
      clientsMap.set(booking.userId, {
        userId: booking.userId,
        name: booking.userName,
        email: booking.userEmail,
        since: booking.createdAt,
        totalBookings: 1,
        lastProgram: booking.type,
        status: "active",
      });
    } else {
      const client = clientsMap.get(booking.userId);
      client.totalBookings += 1;
      client.lastProgram = booking.type; // most recent, since we're iterating oldest→newest
    }
  }

  return Array.from(clientsMap.values()).sort(
    (a, b) => new Date(b.since) - new Date(a.since)
  );
}

export async function getAllBookings() {
  const db = await getDb();
  return db.collection("bookings").find({}).sort({ createdAt: -1 }).toArray();
}
export async function getCompletedPaidBookings() {
  const db = await getDb();
  return db
    .collection("bookings")
    .find({ status: "completed", type: "session" })
    .sort({ updatedAt: -1 })
    .toArray();
}

export async function getReviewableBooking(userId, trainerId) {
  const db = await getDb();

  // Find a completed booking between this user and trainer that hasn't been reviewed yet
  const bookings = await db
    .collection("bookings")
    .find({ userId, trainerId, status: "completed" })
    .sort({ updatedAt: -1 })
    .toArray();

  if (bookings.length === 0) return null;

  const bookingIds = bookings.map((b) => b._id.toString());
  const reviewedIds = await db
    .collection("reviews")
    .find({ bookingId: { $in: bookingIds } })
    .toArray();
  const reviewedSet = new Set(reviewedIds.map((r) => r.bookingId));

  const unreviewed = bookings.find((b) => !reviewedSet.has(b._id.toString()));
  return unreviewed || null;
}

export async function hasUnlockedTrainerVideos(userId, trainerId) {
  const db = await getDb();

  const booking = await db.collection("bookings").findOne({
    userId,
    trainerId,
    type: "session", // must be a PAID session, not a free demo booking
    status: { $in: ["confirmed", "completed"] },
  });

  return !!booking;
}
// Trainers whose videos this customer may watch: whoever accepted their booking,
// their package trainer, and any paid direct session.
export async function getUnlockedTrainers({ id, email }) {
  const db = await getDb();
  const mail = String(email || "").trim().toLowerCase();

  const [accepted, packages, direct] = await Promise.all([
    mail
      ? db.collection("demoBookings").find({ customerEmail: mail, status: { $in: ["Confirmed", "Completed"] } }).toArray()
      : [],
    db
      .collection("enrollments")
      .find({
        $or: [{ userId: String(id) }, ...(mail ? [{ customerEmail: mail }] : [])],
        status: { $in: ["Active", "Completed"] },
      })
      .toArray(),
    db.collection("bookings").find({ userId: id, type: "session", status: { $in: ["confirmed", "completed"] } }).toArray(),
  ]);

  const trainers = new Map();
  for (const item of [...accepted, ...packages, ...direct]) {
    if (item.trainerId) trainers.set(String(item.trainerId), item.trainerName || "Your trainer");
  }
  return [...trainers].map(([trainerId, name]) => ({ id: trainerId, name }));
}
