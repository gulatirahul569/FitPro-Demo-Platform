import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { FEATURES } from "@/lib/features";
import { getLeadByLeadId } from "@/lib/models/lead";
import { processCustomerOnboarding } from "@/lib/models/customer";
import { AadhaarVerificationError } from "@/lib/aadhaarOffline";
import { serializeCustomerForRole } from "@/lib/customerId";

export const runtime = "nodejs";

export async function POST(request, { params }) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { user, error } = await requireRole(["sales", "admin"]);
  if (error) return error;

  const { id } = await params;

  try {
    const lead = await getLeadByLeadId(id);
    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    const form = await request.formData();
    const zipFile = form.get("aadhaarFile");
    if (FEATURES.customerAadhaarKyc && (!zipFile || typeof zipFile === "string")) {
      return NextResponse.json({ error: "Please upload the Aadhaar offline ZIP file." }, { status: 400 });
    }

    const zipBuffer = FEATURES.customerAadhaarKyc
      ? Buffer.from(await zipFile.arrayBuffer())
      : null;
    const shareCode = String(form.get("shareCode") || "");

    const formData = {
      fullName: form.get("fullName"),
      phone: form.get("phone"),
      phoneCountry: form.get("phoneCountry"),
      email: form.get("email"),
      address: form.get("address"),
      pinCode: form.get("pinCode"),
      dob: form.get("dob"),
      gender: form.get("gender"),
      goal: form.get("goal"),
      healthNotes: form.get("healthNotes"),
      emergencyContactName: form.get("emergencyContactName"),
      emergencyContactPhone: form.get("emergencyContactPhone"),
      consent: form.get("consent") === "true" || form.get("consent") === "on",
    };

    const result = await processCustomerOnboarding({
      lead,
      formData,
      aadhaarZipBuffer: zipBuffer,
      shareCode,
      actor: user,
      filledBy: user.role === "admin" ? "admin" : "sales",
    });

    return NextResponse.json({
      ok: true,
      matchStatus: result.matchStatus,
      isPossibleMatch: result.isPossibleMatch,
      customer: serializeCustomerForRole(result.customer, user.role),
    });
  } catch (error) {
    if (error instanceof AadhaarVerificationError || error?.code === "INVALID_UPLOAD") {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error?.message === "CUSTOMER_KEY_SECRET_MISSING" || error?.code === "STORAGE_NOT_CONFIGURED") {
      return NextResponse.json({ error: "Onboarding service is not fully configured." }, { status: 500 });
    }
    console.error("Sales fill onboarding error:", error);
    return NextResponse.json({ error: "Failed to save onboarding details." }, { status: 500 });
  }
}
