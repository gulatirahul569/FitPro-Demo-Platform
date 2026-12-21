import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { createNotification } from "@/lib/models/notification";
import { todayIST } from "@/lib/scheduleUtils";

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

// A customer ASKS to reschedule or cancel. Sales decides: nothing is changed or refunded here.
export async function POST(request, { params }) {
  const session = await auth();
  const email = String(session?.user?.email || "").trim().toLowerCase();
  if (!email) return fail("Please log in again.", 401);

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const type = body?.type;
  if (!["reschedule", "cancel"].includes(type)) return fail("Unknown request.");

  const date = String(body.date || "");
  const time = String(body.time || "");
  if (type === "reschedule" && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || date <= todayIST())) {
    return fail("Pick a date from tomorrow onwards and a time.");
  }

  try {
    const col = (await getDb()).collection("demoBookings");
    const booking = await col.findOne({ bookingId: id, customerEmail: email });
    if (!booking) return fail("Booking not found.", 404);
    if (!["Confirmed", "Waiting for Trainer", "Waiting for Customer", "Rescheduled"].includes(booking.status)) {
      return fail("This booking cannot be changed.", 409);
    }

    const customerRequest = {
      type,
      ...(type === "reschedule" && { date, time }),
      reason: String(body.reason || "").trim().slice(0, 200),
      forDate: booking.date,
      forTime: booking.time,
      at: new Date(),
    };

    // Only one open request for the same slot
    const result = await col.updateOne(
      {
        _id: booking._id,
        $or: [{ "customerRequest.forDate": { $ne: booking.date } }, { "customerRequest.forTime": { $ne: booking.time } }],
      },
      { $set: { customerRequest } }
    );
    if (!result.modifiedCount) return fail("You already sent a request for this session.", 409);

    const wanted = type === "reschedule" ? ` to ${date} ${time}` : "";
    await createNotification({
      role: "sales",
      type: "customer-request",
      title: `${booking.customerName} asks to ${type}`,
      body: `${booking.date} ${booking.time}${wanted}. ${customerRequest.reason}`,
      href: `/sales/leads/${booking.leadId}`,
    }).catch(async (error) => {
      // Sales never saw it, so let the customer try again
      await col.updateOne({ _id: booking._id }, { $unset: { customerRequest: "" } });
      throw error;
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Customer booking request failed:", error);
    return fail("Could not send your request. Please try again.", 500);
  }
}
