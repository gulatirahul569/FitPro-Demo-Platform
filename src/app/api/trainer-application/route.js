import { NextResponse } from "next/server";
import { createPublicApplication } from "@/lib/models/trainerApplication";
import { consumeRateLimit, getClientIp } from "@/lib/models/rateLimit";
import { getAppBaseUrl } from "@/lib/appUrl";
import { verifyTurnstileIfConfigured } from "@/lib/turnstile";
import { StageRuleError } from "@/lib/trainerStageRules";

export async function POST(request) {
  try {
    const formData = await request.formData();

    // Honeypot trap for automated spam bots
    const honeypot = String(formData.get("website") || "").trim();
    if (honeypot) {
      return NextResponse.json(
        {
          ok: true,
          message: "Application submitted! Please check your email to verify your address.",
        },
        { status: 201 }
      );
    }

    const email = String(formData.get("email") || "").trim().toLowerCase();
    const ip = getClientIp(request);

    const rl = await consumeRateLimit({
      scope: "trainer-apply",
      ip,
      email,
      max: 5,
      windowMs: 15 * 60 * 1000,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many application attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds || 60) },
        }
      );
    }

    const turnstileToken =
      formData.get("cf-turnstile-response") || formData.get("turnstileToken") || "";
    const turnstile = await verifyTurnstileIfConfigured({ token: turnstileToken, ip });
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    const resumeEntry = formData.get("resume");
    let resumeFile = null;
    if (resumeEntry && typeof resumeEntry.arrayBuffer === "function" && resumeEntry.size > 0) {
      resumeFile = {
        buffer: Buffer.from(await resumeEntry.arrayBuffer()),
        filename: resumeEntry.name || "resume.pdf",
        contentType: resumeEntry.type || "application/pdf",
      };
    }

    const certEntries = formData.getAll("certificates");
    const certFiles = [];
    for (const entry of certEntries) {
      if (entry && typeof entry.arrayBuffer === "function" && entry.size > 0) {
        certFiles.push({
          buffer: Buffer.from(await entry.arrayBuffer()),
          filename: entry.name || "certificate.pdf",
          contentType: entry.type || "application/octet-stream",
        });
      }
    }

    const data = {
      name: formData.get("name"),
      email,
      phone: formData.get("phone"),
      phoneCountry: formData.get("phoneCountry") || "IN",
      gender: formData.get("gender"),
      city: formData.get("city"),
      specialization: formData.get("specialization"),
      experience: formData.get("experience"),
      bio: formData.get("bio"),
      certification: formData.get("certification"),
      consent: formData.get("consent"),
    };

    const result = await createPublicApplication({
      data,
      resumeFile,
      certFiles,
      baseUrl: getAppBaseUrl(request),
    });

    return NextResponse.json(
      {
        ok: true,
        applicationId: result.applicationId,
        email: result.email,
        message: "Application submitted! Please check your email to verify your address.",
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof StageRuleError) {
      const status =
        err.code === "ACTIVE_APPLICATION_EXISTS" || err.code === "COOLDOWN_ACTIVE" ? 409 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    if (err?.code === "INVALID_UPLOAD") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err?.code === "STORAGE_NOT_CONFIGURED") {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    console.error("POST /api/trainer-application error:", err);
    return NextResponse.json({ error: "Failed to submit application." }, { status: 500 });
  }
}
