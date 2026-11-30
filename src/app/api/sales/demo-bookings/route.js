import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";
import {
  createDemoBooking,
  listDemoBookings,
  getDemoBookingByBookingId,
  DEMO_BOOKING_STATUSES,
} from "@/lib/models/demoBooking";
import { getTrainerProfile } from "@/lib/models/trainerProfile";
import { syncAfterBookingChange } from "@/lib/models/pipelineSync";
import { parseSlotIST } from "@/lib/pipelineRules";

export async function GET(request) {
  const user = await requireSalesUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);

  const bookings = await listDemoBookings({
    status: searchParams.get("status") || "",
    date: searchParams.get("date") || "",
    q: searchParams.get("q") || "",
  });

  return NextResponse.json({ bookings });
}

export async function POST(request) {
  const user = await requireSalesUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }

  const required = [
    "leadId",
    "trainerId",
    "date",
    "time",
  ];

  const missing = required.filter((key) => !body?.[key]);

  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Missing: ${missing.join(", ")}` },
      { status: 400 }
    );
  }

  if (body.status && !DEMO_BOOKING_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  try {
    const db = await getDb();

    const lead = await db.collection("leads").findOne({
      leadId: body.leadId,
    });

    if (!lead) {
      return NextResponse.json(
        { error: "Lead not found." },
        { status: 404 }
      );
    }

    // Main packages go through the package flow (new / returning customer, trial
    // trainers), so the trainer rotation and refund rules always apply.
    if (lead.packageType === "main") {
      return NextResponse.json(
        {
          error:
            "This is a main-package lead. Start the package (new or returning customer) and schedule the session from the Package panel.",
        },
        { status: 409 }
      );
    }

    // Never book a trainer for a lead whose online payment is not confirmed.
    if (lead.paymentStatus === "pending") {
      return NextResponse.json(
        { error: "This lead has not completed payment yet." },
        { status: 409 }
      );
    }

    const slot = parseSlotIST(body.date, body.time);

    if (!slot) {
      return NextResponse.json(
        { error: "Please select a valid date and time." },
        { status: 400 }
      );
    }

    if (slot.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "Please select a future date and time." },
        { status: 400 }
      );
    }

    const trainerProfile = await getTrainerProfile(body.trainerId);

    if (!trainerProfile || !trainerProfile.isListed) {
      return NextResponse.json(
        { error: "This trainer is not available." },
        { status: 404 }
      );
    }

    const result = await createDemoBooking({
      leadId: lead.leadId,

      customerName: lead.name,
      customerPhone: lead.phone,
      customerEmail: lead.email,
      address: lead.address,
      pinCode: lead.pinCode,
      goal: lead.goal,

      trainerId: body.trainerId,
      trainerName: trainerProfile.name,

      date: body.date,
      time: body.time,

      status: body.status || "Waiting for Customer",

      // Payment is taken on the lead, so the booking only copies it. It is never
      // typed in by hand, which keeps the lead and the booking from disagreeing.
      paymentStatus: lead.paymentStatus === "paid" ? "Paid" : "Not Required",
      amount:
        lead.paymentStatus === "paid" && lead.packageType !== "main"
          ? Math.round(Number(lead.amount || 0) / 100) // rupees
          : 0,
      notes: body.notes,

      createdBy: user.id,
      createdByName: user.name,
    });

    // Keep the lead pipeline in step with the new booking.
    const booking = await getDemoBookingByBookingId(result.bookingId);
    const warning = booking
      ? await syncAfterBookingChange({
          booking,
          previousStatus: null,
          by: user.id,
          byName: user.name,
        })
      : "";

    return NextResponse.json({ ...result, warning });
  } catch (error) {
    if (error.message === "TRAINER_ALREADY_BOOKED") {
      return NextResponse.json(
        {
          error:
            "This trainer already has a confirmed demo at the selected time.",
        },
        { status: 409 }
      );
    }

    if (error.message === "DEMO_ALREADY_EXISTS") {
      return NextResponse.json(
        {
          error: `This lead already has an active demo booking (${error.bookingId}). Cancel or decline it before creating another.`,
        },
        { status: 409 }
      );
    }

    console.error("Create demo booking error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}

async function requireSalesUser() {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) return null;

  if (!["sales", "admin"].includes(user.role)) return null;

  return user;
}