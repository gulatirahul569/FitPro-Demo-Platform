import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roleAuth";
import { FEATURES } from "@/lib/features";
import { createLeadOnboardingLink } from "@/lib/models/lead";
import { notifyOnboardingLink } from "@/lib/notifications";
import { getAppBaseUrl } from "@/lib/appUrl";
import { whatsappLink, leadDialNumber } from "@/lib/customerMessages";
import { BRAND } from "@/lib/brand";

export async function POST(request, { params }) {
  if (!FEATURES.customerOnboarding) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const { user, error } = await requireRole(["sales", "admin"]);
  if (error) return error;

  const { id } = await params;

  try {
    const result = await createLeadOnboardingLink(id, {
      by: user.id,
      byName: user.name,
    });

    if (!result) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    const baseUrl = getAppBaseUrl(request);
    const onboardingUrl = `${baseUrl}/onboarding/${result.rawToken}`;

    await notifyOnboardingLink({
      lead: result.lead,
      onboardingUrl,
    });

    const dial = leadDialNumber(result.lead);
    const first = String(result.lead.name || "").split(" ")[0] || "there";
    const waText = `Hi ${first}, this is ${BRAND.name}. Please complete your onboarding here before we schedule your sessions: ${onboardingUrl}`;
    const whatsappUrl = whatsappLink(dial, waText);

    return NextResponse.json({
      url: onboardingUrl,
      whatsappUrl,
      expiresAt: result.expiresAt,
      onboardingStatus: result.lead.onboardingStatus,
    });
  } catch (error) {
    console.error("Create onboarding link error:", error);
    return NextResponse.json({ error: "Could not create onboarding link." }, { status: 500 });
  }
}
