import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { FEATURES } from "@/lib/features";
import { getCustomerTimeline, overrideCustomerLookupKey } from "@/lib/models/customer";
import { overrideLeadCustomerType } from "@/lib/models/lead";

export async function GET(request, { params }) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { user: admin, error } = await requireRole(["admin"]);
  if (error) return error;

  const { id } = await params;
  const timeline = await getCustomerTimeline(id, admin);

  if (!timeline) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  return NextResponse.json(timeline);
}

export async function PATCH(request, { params }) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { user: admin, error } = await requireRole(["admin"]);
  if (error) return error;

  const { id } = await params;
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    if (body?.action === "override-lookup-key") {
      const updated = await overrideCustomerLookupKey(id, {
        dob: body.dob,
        aadhaarLast4: body.aadhaarLast4,
        name: body.name,
        reason: body.reason,
        actor: admin,
      });
      if (!updated) {
        return NextResponse.json({ error: "Customer not found." }, { status: 404 });
      }
      return NextResponse.json({ customer: updated });
    }

    if (body?.action === "override-lead-type") {
      const updatedLead = await overrideLeadCustomerType(body.leadId, {
        customerType: body.customerType,
        reason: body.reason,
        actor: admin,
      });
      if (!updatedLead) {
        return NextResponse.json({ error: "Lead not found." }, { status: 404 });
      }
      return NextResponse.json({ lead: updatedLead });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    if (error?.message === "REASON_REQUIRED") {
      return NextResponse.json({ error: "A written reason is required." }, { status: 400 });
    }
    if (error?.message === "ENROLLMENT_EXISTS") {
      return NextResponse.json({ error: "Cannot change customer type after an enrollment has started." }, { status: 409 });
    }
    if (["INVALID_DOB", "INVALID_AADHAAR_LAST4", "INVALID_NAME"].includes(error?.message)) {
      return NextResponse.json({ error: "Please provide valid DOB, Aadhaar last 4 digits, and name." }, { status: 400 });
    }
    console.error("Admin customer override error:", error);
    return NextResponse.json({ error: "Failed to apply override." }, { status: 500 });
  }
}
