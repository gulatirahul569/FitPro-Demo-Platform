import { NextResponse } from "next/server";
import { runTrainerComplianceCron } from "@/lib/models/trainerProfile";

export async function GET(request) {
  const secret = String(process.env.CRON_SECRET || "").trim();
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const stats = await runTrainerComplianceCron();
    return NextResponse.json({ ok: true, stats });
  } catch (err) {
    console.error("GET /api/cron/trainer-compliance error:", err);
    return NextResponse.json({ error: "Cron job failed." }, { status: 500 });
  }
}
