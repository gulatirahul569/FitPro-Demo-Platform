import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import {
  sanitizeTrainerProfileForRole,
  saveTrainerCertificateUploads,
  TrainerProfileRuleError,
} from "@/lib/models/trainerProfile";

export async function POST(request) {
  const authResult = await requireRole(["trainer"]);
  if (authResult.error) return authResult.error;

  try {
    const formData = await request.formData();
    const entries = formData.getAll("certificates");
    const files = [];
    for (const entry of entries) {
      if (entry && typeof entry.arrayBuffer === "function" && entry.size > 0) {
        files.push({
          buffer: Buffer.from(await entry.arrayBuffer()),
          filename: entry.name || "certificate.pdf",
          contentType: entry.type || "application/octet-stream",
        });
      }
    }

    const updated = await saveTrainerCertificateUploads(authResult.user.id, files);
    return NextResponse.json({
      ok: true,
      profile: sanitizeTrainerProfileForRole(updated, "trainer"),
    });
  } catch (err) {
    if (err instanceof TrainerProfileRuleError || err?.code === "INVALID_UPLOAD") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err?.code === "STORAGE_NOT_CONFIGURED") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    console.error("POST /api/trainer/onboarding/certificates error:", err);
    return NextResponse.json({ error: "Failed to upload certificates." }, { status: 500 });
  }
}
