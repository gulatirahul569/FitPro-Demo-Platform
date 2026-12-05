import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import {
  sanitizeTrainerProfileForRole,
  saveTrainerAadhaarVerification,
  TrainerProfileRuleError,
} from "@/lib/models/trainerProfile";
import { AadhaarVerificationError } from "@/lib/aadhaarOffline";
import { parseCustomerDob } from "@/lib/customerId";

export async function POST(request) {
  const authResult = await requireRole(["trainer"]);
  if (authResult.error) return authResult.error;

  try {
    const formData = await request.formData();
    const zipEntry = formData.get("zip");
    const shareCode = String(formData.get("shareCode") || "").trim();
    const fullName = String(formData.get("fullName") || "").trim();
    const rawDob = String(formData.get("dob") || "").trim();

    let dob = "";
    if (rawDob) {
      const parsed = parseCustomerDob(rawDob);
      if (!parsed) {
        return NextResponse.json({ error: "Please enter a valid date of birth." }, { status: 400 });
      }
      dob = parsed.iso;
    }

    if (!zipEntry || typeof zipEntry.arrayBuffer !== "function" || zipEntry.size === 0) {
      return NextResponse.json(
        { error: "Please select your Aadhaar Offline e-KYC ZIP file." },
        { status: 400 }
      );
    }

    const updated = await saveTrainerAadhaarVerification(authResult.user.id, {
      zipBuffer: Buffer.from(await zipEntry.arrayBuffer()),
      filename: zipEntry.name || "aadhaar.zip",
      contentType: zipEntry.type || "application/zip",
      shareCode,
      fullName: fullName || authResult.user.name,
      dob,
    });

    return NextResponse.json({
      ok: true,
      profile: sanitizeTrainerProfileForRole(updated, "trainer"),
    });
  } catch (err) {
    if (err instanceof AadhaarVerificationError || err instanceof TrainerProfileRuleError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err?.code === "INVALID_UPLOAD") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err?.code === "STORAGE_NOT_CONFIGURED") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    console.error("POST /api/trainer/onboarding/aadhaar error:", err);
    return NextResponse.json({ error: "Failed to verify Aadhaar ZIP." }, { status: 500 });
  }
}
