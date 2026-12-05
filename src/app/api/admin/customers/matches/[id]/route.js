import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { FEATURES } from "@/lib/features";
import { resolvePossibleMatch } from "@/lib/models/customer";

export async function POST(request, { params }) {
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
    const result = await resolvePossibleMatch(id, {
      action: body?.action,
      targetCustomerId: body?.customerId || "",
      actor: admin,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (["MATCH_NOT_FOUND", "CUSTOMER_NOT_FOUND"].includes(error?.message)) {
      return NextResponse.json({ error: "Possible match not found." }, { status: 404 });
    }
    if (["INVALID_CANDIDATE", "INVALID_ACTION"].includes(error?.message)) {
      return NextResponse.json({ error: "Invalid match action." }, { status: 400 });
    }
    console.error("Resolve possible match error:", error);
    return NextResponse.json({ error: "Could not resolve match." }, { status: 500 });
  }
}
