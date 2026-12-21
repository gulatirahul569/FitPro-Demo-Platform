import { setDeviceBookingCookie } from "@/lib/deviceBooking";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createLead, attachOrderToLead, findTimeClash } from "@/lib/models/lead";
import { getPackageBySlug } from "@/lib/models/package";
import { FITNESS_GOALS } from "@/lib/leadOptions";
import { validateSlots } from "@/lib/validateSlots";
import { razorpay } from "@/lib/razorpay";
import { consumeRateLimit, getClientIp } from "@/lib/models/rateLimit";
import { verifyTurnstileIfConfigured } from "@/lib/turnstile";
import {
  getCountry,
  isValidPhone,
  normalizePhone,
  phoneError,
  toE164,
} from "@/lib/phone";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const clean = (value, max) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const cleanTag = (value) =>
  clean(value, 60).toLowerCase().replace(/[^a-z0-9_\-. ]/g, "") || "";

export async function POST(request) {
  try {
    const body = await request.json();

    // Honeypot: real users never fill this hidden field. Pretend success for bots.
    if (body.website) {
      return NextResponse.json({ leadId: "FP-OK" }, { status: 201 });
    }

    const ip = getClientIp(request);
    const rl = await consumeRateLimit({
      scope: "demo-request",
      ip,
      max: 12,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a few minutes and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds || 60) },
        }
      );
    }

    const turnstileToken = body.turnstileToken || body["cf-turnstile-response"] || "";
    const turnstile = await verifyTurnstileIfConfigured({ token: turnstileToken, ip });
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    const name = clean(body.name, 100);
    const email = clean(body.email, 150).toLowerCase();
    const address = clean(body.address, 300);
    const selectedGoal = clean(body.goal, 60);
    const customGoal = clean(body.customGoal, 60);
    const notes = clean(body.notes, 500);
    const packageSlug = clean(body.packageSlug, 80);

    // Phone: country comes from the client, but the rules are enforced here.
    // Unknown or missing country falls back to India.
    const phoneCountry = getCountry(clean(body.phoneCountry, 4)).iso;
    const phone = normalizePhone(body.phone, phoneCountry); // national digits
    const phoneE164 = toE164(body.phone, phoneCountry); // e.g. +919876543210

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!isValidPhone(body.phone, phoneCountry)) {
      return NextResponse.json(
        { error: phoneError(body.phone, phoneCountry) || "Please enter a valid mobile number." },
        { status: 400 }
      );
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (address.length < 6) {
      return NextResponse.json(
        { error: "Please enter your address or PIN code." },
        { status: 400 }
      );
    }
    if (!FITNESS_GOALS.includes(selectedGoal)) {
      return NextResponse.json({ error: "Please choose a fitness goal." }, { status: 400 });
    }
    if (selectedGoal === "Other" && customGoal.length < 2) {
      return NextResponse.json(
        { error: "Please describe your fitness goal." },
        { status: 400 }
      );
    }
    const goal = selectedGoal === "Other" ? customGoal : selectedGoal;
    if (body.consent !== true) {
      return NextResponse.json(
        { error: "Please accept the consent checkbox to continue." },
        { status: 400 }
      );
    }

    // Package is now REQUIRED because we take payment up front.
    if (!packageSlug) {
      return NextResponse.json({ error: "Please choose a package." }, { status: 400 });
    }
    const pkg = await getPackageBySlug(packageSlug);
    if (!pkg || !pkg.active) {
      return NextResponse.json(
        { error: "The selected package is no longer available. Please choose another." },
        { status: 400 }
      );
    }

    // Amount in paise, always from the database, never from the browser.
    const amount = Math.round(Number(pkg.price) * 100);
    if (!Number.isInteger(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "This package cannot be booked online." },
        { status: 400 }
      );
    }

    // Slots: first choice required, second and third optional (see validateSlots).
    const slotError = validateSlots(body.slots);
    if (slotError) {
      return NextResponse.json({ error: slotError }, { status: 400 });
    }

    const rawSlots = Array.isArray(body.slots) ? body.slots.slice(0, 3) : [];
    const slots = [];

    for (let i = 0; i < rawSlots.length; i++) {
      const s = rawSlots[i] || {};
      if (!s.date && !s.time) continue; // empty optional choice

      if (!DATE_RE.test(s.date || "") || !TIME_RE.test(s.time || "")) {
        return NextResponse.json(
          { error: `Preferred slot ${i + 1} has an invalid date or time.` },
          { status: 400 }
        );
      }

      // priority keeps the customer's original ranking (1, 2 or 3)
      slots.push({ priority: i + 1, date: s.date, time: s.time });
    }

    // Never take payment for a time too close to a session they already have
    const clash = await findTimeClash({ email, phoneE164, slots });
    if (clash) {
      // Only the logged-in owner is told which time is taken
      const own = (await auth())?.user?.email?.toLowerCase() === email;
      const when = own ? `on ${clash.date} at ${clash.time}` : "around that time";
      return NextResponse.json(
        {
          code: "TIME_CLASH",
          error: `Please change the time, as you already have a session ${when}. Keep a 2 hour gap. You have not been charged.`,
        },
        { status: 409 }
      );
    }

    const pinMatch = address.match(/\b\d{6}\b/);

    const { leadId } = await createLead({
      name,
      phone,
      phoneE164,
      phoneCountry,
      email,
      address,
      pinCode: pinMatch ? pinMatch[0] : "",
      goal,
      notes,
      slots,
      // Taken from the database, never from the browser
      packageSlug: pkg.slug,
      packageName: pkg.name,
      packageType: pkg.type,
      // Payment: stays "pending" (hidden from sales) until Razorpay confirms
      paymentStatus: "pending",
      amount, // paise
      currency: "INR",
      consent: true,
      consentAt: new Date(),
      source: cleanTag(body.source) || "direct",
      medium: cleanTag(body.medium),
      campaign: cleanTag(body.campaign),
    });

    // Create the Razorpay order and link it to the lead.
    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: leadId,
      notes: { leadId },
    });
    await attachOrderToLead(leadId, order.id);

    // Team/customer notifications now fire only after payment is confirmed
    // (see verify route and webhook).
    const response = NextResponse.json(
      {
        leadId,
        orderId: order.id,
        amount,
        currency: "INR",
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      },
      { status: 201 }
    );
    setDeviceBookingCookie(response, leadId);
    return response;
  } catch (error) {
    console.error("Demo request error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}