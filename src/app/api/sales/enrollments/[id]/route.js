import { NextResponse } from "next/server";
import { requireSales } from "@/lib/salesAuth";
import { getDemoBookingByBookingId } from "@/lib/models/demoBooking";
import {
  getEnrollmentById,
  recordAttemptOutcome,
  requestRefundReview,
} from "@/lib/models/enrollment";
import { pipelineErrorResponse } from "@/lib/pipelineErrors";

export async function GET(request, { params }) {
  const user = await requireSales();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const enrollment = await getEnrollmentById(id);

  if (!enrollment) {
    return NextResponse.json({ error: "Package not found." }, { status: 404 });
  }

  return NextResponse.json({ enrollment });
}

// action "feedback"      : the customer's verdict on a trainer (approved / rejected)
// action "refund-review" : send the package to the admin refund queue
export async function PATCH(request, { params }) {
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
    if (body?.action === "feedback") {
      const bookingId = typeof body.bookingId === "string" ? body.bookingId : "";
      const booking = bookingId ? await getDemoBookingByBookingId(bookingId) : null;

      if (!booking || booking.enrollmentId !== id || booking.kind !== "intro") {
        return NextResponse.json(
          { error: "That intro session does not belong to this package." },
          { status: 404 }
        );
      }

      // Feedback is about a session that really happened.
      if (booking.status !== "Completed") {
        return NextResponse.json(
          { error: "Mark the intro session as Completed first, then record the feedback." },
          { status: 409 }
        );
      }

      const result = await recordAttemptOutcome(id, {
        bookingId,
        outcome: body.outcome,
        reason: body.reason,
        by: user.id,
        byName: user.name,
      });

      return NextResponse.json(result);
    }

    if (body?.action === "refund-review") {
      const result = await requestRefundReview(id, {
        reason: body.reason,
        by: user.id,
        byName: user.name,
      });

      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    const known = pipelineErrorResponse(error);

    if (known) return known;

    console.error("Sales enrollment update error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
