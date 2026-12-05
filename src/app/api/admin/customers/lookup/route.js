import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { FEATURES } from "@/lib/features";
import { lookupCustomersByKey } from "@/lib/models/customer";

export async function POST(request) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { user: admin, error } = await requireRole(["admin"]);
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const matches = await lookupCustomersByKey(
      {
        dob: body?.dob,
        aadhaarLast4: body?.aadhaarLast4,
        name: body?.name,
      },
      admin
    );

    if (matches.length === 0) {
      return NextResponse.json({ error: "No match", matches: [] }, { status: 404 });
    }

    return NextResponse.json({ matches });
  } catch (error) {
    if (error?.message === "CUSTOMER_KEY_SECRET_MISSING") {
      return NextResponse.json({ error: "Customer key secret is not configured." }, { status: 500 });
    }
    console.error("Customer lookup error:", error);
    return NextResponse.json({ error: "No match", matches: [] }, { status: 404 });
  }
}
