import crypto from "crypto";
import { NextResponse } from "next/server";
import { markLeadPaid } from "@/lib/models/lead";
import { notifyPaidLead } from "@/lib/notifications";

export const runtime = "nodejs";

export async function POST(req) {
  const secret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!secret) {
    return NextResponse.json({ error: "Payment verification is not configured." }, { status: 503 });
  }

  try {
    const body = await req.json();
    const razorpay_order_id = String(body?.razorpay_order_id || "").trim();
    const razorpay_payment_id = String(body?.razorpay_payment_id || "").trim();
    const razorpay_signature = String(body?.razorpay_signature || "").trim();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: "Missing payment verification fields." }, { status: 400 });
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (
      expected.length !== razorpay_signature.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpay_signature))
    ) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    // Returns the lead only on the first confirmation (idempotent),
    // so the webhook and this route can't send duplicate notifications.
    const lead = await markLeadPaid({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
    });
    if (lead) await notifyPaidLead(lead);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Verify error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}