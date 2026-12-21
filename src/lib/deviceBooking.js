// Lets the device that made a booking see its status while logged out.
// The cookie is signed and httpOnly, so it cannot be edited to point at another booking.
import { signOnboardingVerification, verifyOnboardingCookie } from "@/lib/onboardingCookie";
import { getDb } from "@/lib/db";

export const DEVICE_COOKIE = "kpwellora_booking";
const PURPOSE = "device-booking";
const TTL_SECONDS = 30 * 24 * 60 * 60;

export function setDeviceBookingCookie(response, leadId) {
  response.cookies.set(DEVICE_COOKIE, signOnboardingVerification(PURPOSE, leadId, TTL_SECONDS * 1000), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

// Returns status only: no name, phone, email or address.
export async function getDeviceBooking(cookieValue) {
  const leadId = String(cookieValue || "").split(".")[1];
  if (!leadId || !verifyOnboardingCookie(cookieValue, PURPOSE, leadId)) return null;

  const db = await getDb();
  const lead = await db.collection("leads").findOne({ leadId });
  if (!lead || lead.paymentStatus === "pending") return null;

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const bookings = await db
    .collection("demoBookings")
    .find({ leadId, date: { $gte: today }, status: { $in: ["Confirmed", "Waiting for Customer", "Waiting for Trainer", "Rescheduled"] } })
    .sort({ date: 1, time: 1 })
    .toArray();
  const booking = bookings.find((b) => b.status === "Confirmed") || bookings[0] || null;

  return {
    latestLead: { packageName: lead.packageName || "", status: lead.status || "" },
    nextBooking: booking
      ? {
          status: booking.status,
          date: booking.date,
          time: booking.time,
          trainerName: booking.status === "Confirmed" ? booking.trainerName || "" : "",
        }
      : null,
  };
}
