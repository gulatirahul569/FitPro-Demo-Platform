import { NextResponse } from "next/server";
import { requireSales } from "@/lib/salesAuth";
import { getLeadByLeadId, setLeadCustomerType } from "@/lib/models/lead";
import { createEnrollmentForLead } from "@/lib/models/enrollment";
import { getTrainerProfile } from "@/lib/models/trainerProfile";
import { CUSTOMER_TYPES } from "@/lib/leadOptions";
import { pipelineErrorResponse } from "@/lib/pipelineErrors";

// Starts a main package for a lead.
//   customerType "new"       -> trial first (up to 3 trainers)
//   customerType "returning" -> package starts directly (trainer optional here)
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

  if (!CUSTOMER_TYPES.includes(body?.customerType)) {
    return NextResponse.json({ error: "Choose new or returning customer." }, { status: 400 });
  }

  try {
    const lead = await getLeadByLeadId(id);

    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    if (lead.packageType !== "main") {
      return NextResponse.json(
        { error: "Only main-package leads can start a package." },
        { status: 409 }
      );
    }

    let trainer = null;

    if (body.customerType === "returning" && body.trainerId) {
      const profile = await getTrainerProfile(body.trainerId);

      if (!profile || !profile.isListed) {
        return NextResponse.json({ error: "This trainer is not available." }, { status: 404 });
      }

      trainer = { trainerId: body.trainerId, trainerName: profile.name };
    }

    try {
      await setLeadCustomerType(id, body.customerType, user.id, user.name);
    } catch (error) {
      if (error.message === "ENROLLMENT_EXISTS") {
        return NextResponse.json(
          { error: "This package has already been started." },
          { status: 409 }
        );
      }

      throw error;
    }

    const fresh = await getLeadByLeadId(id);

    const { enrollment, created, warning } = await createEnrollmentForLead(fresh, {
      startMode: body.customerType === "returning" ? "direct" : "trial",
      trainer,
      by: user.id,
      byName: user.name,
    });

    return NextResponse.json({ enrollment, created, warning });
  } catch (error) {
    const known = pipelineErrorResponse(error);

    if (known) return known;

    console.error("Start package error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
