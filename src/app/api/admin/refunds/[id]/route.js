import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { processRefund, reopenTrial } from "@/lib/models/enrollment";
import { pipelineErrorResponse } from "@/lib/pipelineErrors";

// Admin only. Decides what happens to a package in Refund Review:
//   action "refund" : send money back through the payment gateway (amount in rupees)
//   action "reopen" : give the customer more trainer attempts instead of refunding
export async function POST(request, { params }) {
  const admin = await requireAdmin();

  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    if (body?.action === "refund") {
      const rupees = Number(body.amount);

      // Whole paise only (₹8500.50 is fine, ₹8500.505 is not).
      const amountPaise = Math.round(rupees * 100);

      if (!Number.isFinite(rupees) || Math.abs(rupees * 100 - amountPaise) > 1e-6) {
        return NextResponse.json({ error: "Enter a valid refund amount." }, { status: 400 });
      }

      const result = await processRefund(id, {
        amountPaise,
        note: typeof body.note === "string" ? body.note : "",
        by: admin.id,
        byName: admin.name,
      });

      if (!result.ok) {
        return NextResponse.json(
          {
            error: `The payment gateway did not complete the refund: ${result.error}`,
            enrollment: result.enrollment,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({ enrollment: result.enrollment, warning: result.warning });
    }

    if (body?.action === "reopen") {
      const result = await reopenTrial(id, {
        extraAttempts: Number(body.extraAttempts) || 1,
        reason: body.reason,
        by: admin.id,
        byName: admin.name,
      });

      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    const known = pipelineErrorResponse(error);

    if (known) return known;

    console.error("Admin refund error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
