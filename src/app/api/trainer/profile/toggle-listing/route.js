import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  getTrainerProfile,
  requestListing,
  unlistProfile,
  republish,
  sanitizeTrainerProfileForRole,
} from "@/lib/models/trainerProfile";
import { FEATURES } from "@/lib/features";
import { checkTrainerSelectable } from "@/lib/trainerEligibility";
import { StageRuleError } from "@/lib/trainerStageRules";

const REQUIRED_FIELDS = ["specialization", "bio", "price", "location", "category"];

export async function POST(request) {
  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { listed } = await request.json();
  const profile = await getTrainerProfile(session.user.id);
  const role = session.user.role === "admin" ? "admin" : "trainer";

  if (!listed) {
    const updated = await unlistProfile(session.user.id, {
      reason: "Trainer unlisted from directory",
      actor: {
        id: session.user.id,
        role: session.user.role,
        name: session.user.name || "Trainer",
      },
    });
    return NextResponse.json({ profile: sanitizeTrainerProfileForRole(updated, role) });
  }

  const selectable = checkTrainerSelectable(profile, {
    requireListed: false,
    enforceVerification: FEATURES.trainerVerification,
  });
  if (!selectable.ok) {
    return NextResponse.json(
      { error: selectable.reasons[0] || selectable.reason },
      { status: 400 }
    );
  }

  const missing = REQUIRED_FIELDS.filter((field) => !profile?.[field]);
  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Please complete these fields first: ${missing.join(", ")}` },
      { status: 400 }
    );
  }

  try {
    if (profile?.listingStatus === "approved") {
      const updated = await republish(session.user.id);
      return NextResponse.json({ profile: sanitizeTrainerProfileForRole(updated, role) });
    }

    if (profile?.listingStatus === "pending") {
      return NextResponse.json(
        { error: "Your listing request is already pending admin review." },
        { status: 409 }
      );
    }

    const updated = await requestListing(session.user.id);
    return NextResponse.json({
      profile: sanitizeTrainerProfileForRole(updated, role),
      requiresReview: true,
    });
  } catch (err) {
    if (err instanceof StageRuleError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    throw err;
  }
}
