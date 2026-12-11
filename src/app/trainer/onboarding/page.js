import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { FEATURES } from "@/lib/features";
import {
  getTrainerProfile,
  sanitizeTrainerProfileForRole,
} from "@/lib/models/trainerProfile";
import TrainerOnboardingClient from "@/components/trainer/TrainerOnboardingClient";

export default async function TrainerOnboardingPage() {
  if (!FEATURES.trainerVerification) {
    redirect("/trainer/dashboard");
  }

  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    redirect("/login");
  }

  const profile = await getTrainerProfile(session.user.id);
  const safeProfile = sanitizeTrainerProfileForRole(
    profile || { userId: session.user.id, name: session.user.name, email: session.user.email },
    "trainer"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-black">Trainer Onboarding &amp; KYC</h1>
        <p className="mt-1 text-sm text-gray-500">
          Complete identity verification, upload your selfie and certificates, and submit your police
          clearance to become eligible for client sessions.
        </p>
      </div>

      <TrainerOnboardingClient initialProfile={safeProfile} userName={session.user.name || ""} />
    </div>
  );
}
