import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import {
  sanitizeTrainerProfileForRole,
  saveTrainerPoliceUpload,
} from "@/lib/models/trainerProfile";

export async function POST(request) {
  const authResult = await requireRole(["trainer"]);
  if (authResult.error) return authResult.error;

  try {
    const formData = await request.formData();
    const file = formData.get("police");
    if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
      return NextResponse.json(
        { error: "Please attach your Police Clearance Certificate (PDF/JPG/PNG)." },
        { status: 400 }
      );
    }

    const updated = await saveTrainerPoliceUpload(authResult.user.id, {
      buffer: Buffer.from(await file.arrayBuffer()),
      filename: file.name || "police-clearance.pdf",
      contentType: file.type || "application/pdf",
    });

    return NextResponse.json({
      ok: true,
      profile: sanitizeTrainerProfileForRole(updated, "trainer"),
    });
  } catch (err) {
    if (err?.code === "INVALID_UPLOAD") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err?.code === "STORAGE_NOT_CONFIGURED") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    console.error("POST /api/trainer/onboarding/police error:", err);
    return NextResponse.json({ error: "Failed to upload police clearance." }, { status: 500 });
  }
}
