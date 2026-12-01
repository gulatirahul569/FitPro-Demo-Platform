import { NextResponse } from "next/server";
import { requireSales } from "@/lib/salesAuth";
import { addLeadSlot } from "@/lib/models/lead";

// Adds a time the customer agreed to on the phone, for the case where none of the
// customer's own preferred times is left to choose from.
export async function POST(request, { params }) {
  const user = await requireSales();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const lead = await addLeadSlot(id, { date: body?.date, time: body?.time }, user.id, user.name);

    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const known = {
      INVALID_SLOT: ["Please select a valid date and time.", 400],
      SLOT_IN_PAST: ["Please select a future date and time.", 400],
      SLOT_EXISTS: ["That time is already in the list.", 409],
      TOO_MANY_SLOTS: ["Too many times have been added to this lead.", 409],
    }[error?.message];

    if (known) return NextResponse.json({ error: known[0] }, { status: known[1] });

    console.error("Add lead slot error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
