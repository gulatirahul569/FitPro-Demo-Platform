import { NextResponse } from "next/server";
import { FEATURES } from "@/lib/features";
import {
  getLeadByOnboardingToken,
  hashOnboardingToken,
  verifyOnboardingLinkPhone,
} from "@/lib/models/lead";
import { processCustomerOnboarding } from "@/lib/models/customer";
import { AadhaarVerificationError } from "@/lib/aadhaarOffline";
import { consumeRateLimit, getClientIp } from "@/lib/models/rateLimit";
import { signOnboardingVerification, verifyOnboardingCookie } from "@/lib/onboardingCookie";

export const runtime = "nodejs";

const COOKIE_NAME = "kpwellora_ob_v";

export async function GET(request, { params }) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { token } = await params;
  const ip = getClientIp(request);
  const rl = await consumeRateLimit({ scope: "onboarding-get", ip, token, max: 30 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const lead = await getLeadByOnboardingToken(token);
  if (!lead) {
    return NextResponse.json(
      { valid: false, error: "This onboarding link is invalid or has already been used." },
      { status: 404 }
    );
  }

  if (lead.onboardingStatus === "complete") {
    return NextResponse.json({ valid: false, alreadyComplete: true });
  }

  if (lead.onboardingTokenExpiresAt && new Date(lead.onboardingTokenExpiresAt).getTime() <= Date.now()) {
    return NextResponse.json({ valid: false, expired: true });
  }

  if (lead.onboardingLockedAt || (lead.onboardingPhoneAttempts || 0) >= 5) {
    return NextResponse.json({ valid: false, locked: true });
  }

  const tokenHash = hashOnboardingToken(token);
  const cookieVal = request.cookies.get(COOKIE_NAME)?.value;
  const phoneVerified = verifyOnboardingCookie(cookieVal, tokenHash, lead.leadId);

  return NextResponse.json({
    valid: true,
    phoneVerified,
    packageName: lead.packageName,
    prefill: phoneVerified
      ? {
          fullName: lead.name || "",
          phone: lead.phoneE164 || lead.phone || "",
          email: lead.email || "",
          address: lead.address || "",
          pinCode: lead.pinCode || "",
          goal: lead.goal || "",
        }
      : null,
  });
}

export async function POST(request, { params }) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { token } = await params;
  const ip = getClientIp(request);
  const rl = await consumeRateLimit({ scope: "onboarding-post", ip, token, max: 20 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const contentType = request.headers.get("content-type") || "";

  // Step 1: phone verification check
  if (contentType.includes("application/json")) {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    if (body?.action !== "verify-phone") {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    const verdict = await verifyOnboardingLinkPhone(token, body.phone);
    if (!verdict.ok) {
      return NextResponse.json(
        { error: verdict.error, locked: Boolean(verdict.locked), attemptsLeft: verdict.attemptsLeft },
        { status: verdict.status }
      );
    }

    const tokenHash = hashOnboardingToken(token);
    const cookieVal = signOnboardingVerification(tokenHash, verdict.lead.leadId);
    const res = NextResponse.json({
      ok: true,
      prefill: {
        fullName: verdict.lead.name || "",
        phone: verdict.lead.phoneE164 || verdict.lead.phone || "",
        email: verdict.lead.email || "",
        address: verdict.lead.address || "",
        pinCode: verdict.lead.pinCode || "",
        goal: verdict.lead.goal || "",
      },
    });
    res.cookies.set(COOKIE_NAME, cookieVal, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 30 * 60,
    });
    return res;
  }

  // Step 2: form + Aadhaar offline ZIP submission
  try {
    const lead = await getLeadByOnboardingToken(token);
    if (!lead) {
      return NextResponse.json({ error: "This onboarding link is invalid or has already been used." }, { status: 404 });
    }

    if (lead.onboardingStatus === "complete") {
      return NextResponse.json({ error: "Onboarding is already complete." }, { status: 409 });
    }

    if (lead.onboardingTokenExpiresAt && new Date(lead.onboardingTokenExpiresAt).getTime() <= Date.now()) {
      return NextResponse.json({ error: "This onboarding link has expired." }, { status: 410 });
    }

    if (lead.onboardingLockedAt || (lead.onboardingPhoneAttempts || 0) >= 5) {
      return NextResponse.json({ error: "This onboarding link is locked." }, { status: 423 });
    }

    const tokenHash = hashOnboardingToken(token);
    const cookieVal = request.cookies.get(COOKIE_NAME)?.value;
    const hasCookie = verifyOnboardingCookie(cookieVal, tokenHash, lead.leadId);

    const form = await request.formData();

    if (!hasCookie) {
      // Fallback: also validate the submitted phone number via the counter-protected verifier
      const phoneVerdict = await verifyOnboardingLinkPhone(token, form.get("phone"));
      if (!phoneVerdict.ok) {
        return NextResponse.json({ error: phoneVerdict.error, locked: Boolean(phoneVerdict.locked) }, { status: phoneVerdict.status });
      }
    }

    const zipFile = form.get("aadhaarFile");
    if (FEATURES.customerAadhaarKyc && (!zipFile || typeof zipFile === "string")) {
      return NextResponse.json({ error: "Please upload your Aadhaar Offline e-KYC ZIP file." }, { status: 400 });
    }

    const zipBuffer = FEATURES.customerAadhaarKyc
      ? Buffer.from(await zipFile.arrayBuffer())
      : null;
    const shareCode = String(form.get("shareCode") || "");

    await processCustomerOnboarding({
      lead,
      formData: {
        fullName: form.get("fullName"),
        phone: form.get("phone") || lead.phoneE164 || lead.phone,
        phoneCountry: form.get("phoneCountry") || lead.phoneCountry,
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
      },
      aadhaarZipBuffer: zipBuffer,
      shareCode,
      filledBy: "customer",
    });

    const res = NextResponse.json({ ok: true });
    res.cookies.delete(COOKIE_NAME);
    return res;
  } catch (error) {
    if (error instanceof AadhaarVerificationError || error?.code === "INVALID_UPLOAD") {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error?.message === "CUSTOMER_KEY_SECRET_MISSING" || error?.code === "STORAGE_NOT_CONFIGURED") {
      return NextResponse.json({ error: "Onboarding service is temporarily unavailable." }, { status: 500 });
    }
    console.error("Public onboarding submit error:", error);
    return NextResponse.json({ error: "Could not complete onboarding. Please try again." }, { status: 500 });
  }
}
