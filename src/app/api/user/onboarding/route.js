import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { FEATURES } from "@/lib/features";
import {
  findPendingOnboardingLeadsForUser,
  getLeadByLeadId,
} from "@/lib/models/lead";
import { processCustomerOnboarding } from "@/lib/models/customer";
import { AadhaarVerificationError } from "@/lib/aadhaarOffline";
import { getDb } from "@/lib/db";
import { serializeCustomerForRole } from "@/lib/customerId";

export const runtime = "nodejs";

export async function GET() {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const session = await auth();
  const user = session?.user;
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "user") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const [pendingLeads, customer] = await Promise.all([
    findPendingOnboardingLeadsForUser(user.email),
    db.collection("customers").findOne({ userId: String(user.id) }),
  ]);

  return NextResponse.json({
    pendingLeads: pendingLeads.map((l) => ({
      leadId: l.leadId,
      packageName: l.packageName,
      name: l.name,
      email: l.email,
      phone: l.phoneE164 || l.phone,
      address: l.address,
      pinCode: l.pinCode,
      goal: l.goal,
      onboardingStatus: l.onboardingStatus || "not_started",
    })),
    customer: serializeCustomerForRole(
      customer ? JSON.parse(JSON.stringify(customer)) : null,
      "user"
    ),
  });
}

export async function POST(request) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const session = await auth();
  const user = session?.user;
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "user") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const leadId = String(form.get("leadId") || "").trim();
    const lead = await getLeadByLeadId(leadId);

    if (!lead || lead.email?.toLowerCase() !== String(user.email || "").toLowerCase()) {
      return NextResponse.json({ error: "Matching request not found." }, { status: 404 });
    }

    if (lead.onboardingStatus === "complete") {
      return NextResponse.json({ error: "Onboarding is already complete." }, { status: 409 });
    }

    const zipFile = form.get("aadhaarFile");
    if (FEATURES.customerAadhaarKyc && (!zipFile || typeof zipFile === "string")) {
      return NextResponse.json({ error: "Please upload your Aadhaar Offline e-KYC ZIP file." }, { status: 400 });
    }

    const zipBuffer = FEATURES.customerAadhaarKyc
      ? Buffer.from(await zipFile.arrayBuffer())
      : null;
    const shareCode = String(form.get("shareCode") || "");

    const result = await processCustomerOnboarding({
      lead,
      formData: {
        fullName: form.get("fullName"),
        phone: form.get("phone") || lead.phoneE164 || lead.phone,
        phoneCountry: form.get("phoneCountry") || lead.phoneCountry,
        email: lead.email,
        address: form.get("address"),
        pinCode: form.get("pinCode"),
        dob: form.get("dob"),
        gender: form.get("gender"),
        goal: form.get("goal"),
        healthNotes: form.get("healthNotes"),
        emergencyContactName: form.get("emergencyContactName"),
        emergencyContactPhone: form.get("emergencyContactPhone"),
        consent: form.get("consent") === "true" || form.get("consent") === "on",
      },
      aadhaarZipBuffer: zipBuffer,
      shareCode,
      actor: user,
      filledBy: "customer",
    });

    return NextResponse.json({
      ok: true,
      matchStatus: result.matchStatus,
      isPossibleMatch: result.isPossibleMatch,
      customer: serializeCustomerForRole(result.customer, "user"),
    });
  } catch (error) {
    if (error instanceof AadhaarVerificationError || error?.code === "INVALID_UPLOAD") {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("User onboarding submit error:", error);
    return NextResponse.json({ error: "Could not submit onboarding." }, { status: 500 });
  }
}
