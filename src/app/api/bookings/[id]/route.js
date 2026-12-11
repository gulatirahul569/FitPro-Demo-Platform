import { NextResponse } from "next/server";
import { FEATURES } from "@/lib/features";
import { auth } from "@/auth";
import { updateBookingStatus } from "@/lib/models/booking";

export async function PATCH(request, { params }) {
  if (!FEATURES.directBooking) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const { status } = body || {};

  if (!["confirmed", "completed", "cancelled"].includes(status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const updated = await updateBookingStatus(id, session.user.id, status, {
    isAdmin: session.user.role === "admin",
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Booking not found or you don't have permission to update it." },
      { status: 404 }
    );
  }

  return NextResponse.json({ booking: updated });
}