import { auth } from "../../../auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { Calendar, MapPin, Phone } from "lucide-react";

import DemoBookingActions from "@/components/trainers/DemoBookingActions";
import { getSelectableSlots } from "@/lib/preferredSlots";

export const metadata = { title: "Demo Bookings" };

const FINAL = ["Completed", "Cancelled", "No Show", "Declined by Trainer"];

// "16:45" -> "04:45 PM". Falls back to the original text if it isn't HH:mm.
function fmt12(time) {
  if (!time) return "";
  const [h, m] = String(time).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const period = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

// What kind of session is this, in words the trainer understands.
function kindLabel(booking) {
  if (booking.kind === "intro") {
    return booking.attemptNumber
      ? `Intro session (trainer attempt ${booking.attemptNumber})`
      : "Intro session";
  }

  if (booking.kind === "package-session") return "Package session";

  return "Demo session";
}

export default async function TrainerDemoBookingsPage() {
  const session = await auth();

  if (
    !session?.user ||
    (session.user.role !== "trainer" && session.user.role !== "admin")
  ) {
    redirect("/login");
  }

  const db = await getDb();

  const rawBookings = await db
    .collection("demoBookings")
    .find({ trainerId: session.user.id })
    .sort({ date: 1, time: 1 })
    .limit(100)
    .toArray();

  // Convert MongoDB ObjectIds and Dates into plain JSON-safe objects
  const parsed = JSON.parse(JSON.stringify(rawBookings));

  // When a trainer reschedules a demo or intro session, they may only propose one of the
  // customer's OTHER preferred times. Only the times are loaded, nothing else about the lead.
  const leadIds = [
    ...new Set(
      parsed
        .filter((b) => !FINAL.includes(b.status) && b.kind !== "package-session")
        .map((b) => b.leadId)
    ),
  ];

  const leads = await db
    .collection("leads")
    .find({ leadId: { $in: leadIds } })
    .project({ leadId: 1, slots: 1 })
    .toArray();

  const slotsByLead = new Map(leads.map((l) => [l.leadId, l.slots || []]));

  // Times this trainer is already busy with.
  const busy = parsed
    .filter((b) => ["Confirmed", "Completed"].includes(b.status))
    .map((b) => ({ date: b.date, time: b.time }));

  const withOptions = parsed.map((b) => ({
    ...b,
    slotOptions:
      FINAL.includes(b.status) || b.kind === "package-session"
        ? []
        : getSelectableSlots(slotsByLead.get(b.leadId), {
            exclude: [{ date: b.date, time: b.time }, ...busy],
          }),
  }));

  // Things that still need attention first (soonest at the top), finished ones after.
  const bookings = [
    ...withOptions.filter((b) => !FINAL.includes(b.status)),
    ...withOptions.filter((b) => FINAL.includes(b.status)).reverse(),
  ];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-black">
        Demo Bookings
      </h1>

      <p className="mb-6 text-sm text-gray-500">
        Demo, intro and package sessions assigned to you by the FitPro sales team.
      </p>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">
            <Calendar size={22} className="text-gray-400" />
          </div>

          <p className="mt-4 text-sm text-gray-400">
            No demo bookings yet.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <div
              key={booking.bookingId}
              className="rounded-2xl border border-gray-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-black">
                    {booking.customerName}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {booking.bookingId} · Lead {booking.leadId}
                  </p>

                  <p className="mt-2 inline-block rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
                    {kindLabel(booking)}
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    booking.status === "Confirmed"
                      ? "bg-green-50 text-green-700"
                      : booking.status === "Completed"
                      ? "bg-teal-50 text-teal-700"
                      : booking.status === "Declined by Trainer"
                      ? "bg-red-50 text-red-700"
                      : booking.status === "Cancelled" ||
                        booking.status === "No Show"
                      ? "bg-gray-100 text-gray-500"
                      : "bg-yellow-50 text-yellow-700"
                  }`}
                >
                  {booking.status}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 text-sm text-gray-600 sm:grid-cols-3">
                <p className="flex items-center gap-2">
                  <Calendar size={15} className="text-gray-400" />
                  {booking.date} · {fmt12(booking.time)}
                </p>

                <p className="flex items-start gap-2">
                  <MapPin
                    size={15}
                    className="mt-0.5 shrink-0 text-gray-400"
                  />
                  <span>{booking.address}</span>
                </p>

                <p className="flex items-center gap-2">
                  <Phone size={15} className="text-gray-400" />
                  {booking.customerPhone}
                </p>
              </div>

              {booking.goal && (
                <p className="mt-3 text-sm text-gray-600">
                  Goal:{" "}
                  <span className="font-medium text-black">
                    {booking.goal}
                  </span>
                </p>
              )}

              {booking.notes && (
                <p className="mt-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-600">
                  {booking.notes}
                </p>
              )}

              {/* Trainer accept / decline actions */}
              <DemoBookingActions booking={booking} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}