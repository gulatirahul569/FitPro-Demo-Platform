import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  getTrainerProfile,
  sanitizeTrainerProfileForRole,
  TRAINER_CONSENT_VERSION,
  upsertTrainerProfile,
} from "@/lib/models/trainerProfile";
import { parseCustomerDob } from "@/lib/customerId";
import { isSafeMediaUrl } from "@/lib/urlValidation";

function parseListInput(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v || "").trim()).filter(Boolean);
  }
  return String(value || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export async function GET() {
  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await getTrainerProfile(session.user.id);
  const role = session.user.role === "admin" ? "admin" : "trainer";
  return NextResponse.json({ profile: sanitizeTrainerProfileForRole(profile, role) });
}

export async function PATCH(request) {
  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const {
      photo,
      phone,
      gender,
      dob,
      specialization,
      category,
      price,
      experience,
      certification,
      location,
      bio,
      specialties,
      languages,
      areasServed,
      availability,
      emergencyContact,
      payoutDetails,
      consentAccepted,
      gymId,
    } = body || {};

    if (photo !== undefined && !isSafeMediaUrl(photo, { allowEmpty: true, allowRelative: true })) {
      return NextResponse.json({ error: "Photo must be a valid https:// URL." }, { status: 400 });
    }

    let parsedPrice;
    if (price !== undefined && price !== "" && price !== null) {
      const n = Number(price);
      if (!Number.isFinite(n) || n <= 0) {
        return NextResponse.json({ error: "Monthly coaching fee must be a positive number." }, { status: 400 });
      }
      parsedPrice = Math.round(n);
    }

    const existingProfile = await getTrainerProfile(session.user.id);
    const gymChanged = (gymId || "") !== (existingProfile?.gymId || "");

    const updateData = {
      name: session.user.name,
      email: session.user.email,
      photo,
      phone,
      specialization,
      category,
      ...(parsedPrice !== undefined ? { price: parsedPrice } : {}),
      experience,
      certification,
      location,
      bio,
      specialties,
      availability,
      gymId: gymId || null,
    };

    if (gender !== undefined) {
      updateData.gender = String(gender || "").trim().slice(0, 40);
    }

    if (dob !== undefined && String(dob).trim()) {
      const parsed = parseCustomerDob(dob);
      if (!parsed) {
        return NextResponse.json({ error: "Invalid date of birth." }, { status: 400 });
      }
      updateData.dob = parsed.iso;
    }

    if (languages !== undefined) {
      updateData.languages = parseListInput(languages);
    }

    if (areasServed !== undefined) {
      updateData.areasServed = parseListInput(areasServed);
    }

    if (emergencyContact !== undefined && emergencyContact && typeof emergencyContact === "object") {
      updateData.emergencyContact = {
        name: String(emergencyContact.name || "").trim().slice(0, 120),
        phone: String(emergencyContact.phone || "").trim().slice(0, 30),
        relation: String(emergencyContact.relation || "").trim().slice(0, 60),
      };
    }

    if (payoutDetails !== undefined && payoutDetails && typeof payoutDetails === "object") {
      updateData.payoutDetails = {
        method: payoutDetails.method === "bank" ? "bank" : payoutDetails.method === "upi" ? "upi" : existingProfile?.payoutDetails?.method || "upi",
        upiId: String(payoutDetails.upiId || "").trim().slice(0, 120),
        bankName: String(payoutDetails.bankName || "").trim().slice(0, 120),
        accountHolder: String(payoutDetails.accountHolder || "").trim().slice(0, 120),
        accountNumber: String(payoutDetails.accountNumber || "").trim().slice(0, 40),
        ifsc: String(payoutDetails.ifsc || "").trim().toUpperCase().slice(0, 20),
      };
    }

    if (consentAccepted === true && !existingProfile?.consentAt) {
      updateData.consentAt = new Date();
      updateData.consentVersion = TRAINER_CONSENT_VERSION;
    }

    if (gymChanged) {
      updateData.gymStatus = gymId ? "pending" : null;
    }

    const updated = await upsertTrainerProfile(session.user.id, updateData);
    const role = session.user.role === "admin" ? "admin" : "trainer";

    return NextResponse.json({ profile: sanitizeTrainerProfileForRole(updated, role) });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
