import { NextResponse } from "next/server";
import { requireSales } from "@/lib/salesAuth";
import { scheduleEnrollmentSession } from "@/lib/models/enrollmentSessions";
import { pipelineErrorResponse } from "@/lib/pipelineErrors";

// Schedules the next session of a package: an intro session while the package is in
// trial, a regular session once it is active. The server decides which one.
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
    const result = await scheduleEnrollmentSession({
      enrollmentId: id,
      trainerId: typeof body?.trainerId === "string" ? body.trainerId : "",
      date: body?.date,
      time: body?.time,
      notes: typeof body?.notes === "string" ? body.notes.trim().slice(0, 500) : "",
      user,
    });

    return NextResponse.json(result);
  } catch (error) {
    const known = pipelineErrorResponse(error);

    if (known) return known;

    if (error?.message === "ENROLLMENT_REQUIRED") {
      return NextResponse.json({ error: "Package not found." }, { status: 404 });
    }

    console.error("Schedule package session error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
