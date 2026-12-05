import { NextResponse } from "next/server";
import { isRuleError } from "@/lib/enrollmentRules";

const NOT_FOUND = ["ENROLLMENT_NOT_FOUND"];

const BAD_INPUT = [
  "INVALID_SLOT",
  "SLOT_IN_PAST",
  "SLOT_NOT_PREFERRED",
  "INVALID_OUTCOME",
  "REASON_REQUIRED",
  "INVALID_AMOUNT",
  "TRAINER_REQUIRED",
  "INVALID_START_MODE",
  "INVALID_EXTRA_ATTEMPTS",
  "INVALID_ATTEMPT_STATUS",
  "BOOKING_REQUIRED",
];

// Onboarding gate codes ("ONBOARDING_REQUIRED", "POSSIBLE_MATCH_PENDING") fall into 409 Conflict.

// Turns a rule or booking error into a clean API response, or returns null when the
// error is something unexpected (the caller then logs it and answers with a 500).
export function pipelineErrorResponse(error) {
  if (isRuleError(error)) {
    const status = NOT_FOUND.includes(error.code)
      ? 404
      : BAD_INPUT.includes(error.code)
        ? 400
        : 409;

    return NextResponse.json({ error: error.message, code: error.code }, { status });
  }

  if (error?.message === "TRAINER_ALREADY_BOOKED") {
    return NextResponse.json(
      { error: "This trainer already has a confirmed session at that time." },
      { status: 409 }
    );
  }

  if (error?.message === "DEMO_ALREADY_EXISTS") {
    return NextResponse.json(
      {
        error: `This lead already has an active demo booking (${error.bookingId}). Cancel or decline it before creating another.`,
      },
      { status: 409 }
    );
  }

  return null;
}
