import { auth } from "@/auth";
import { getTrainerProfile } from "@/lib/models/trainerProfile";
import TrainerShell from "@/components/trainer/TrainerShell";

export default async function TrainerLayout({ children }) {
  const session = await auth();
  let onboardingStage = null;

  if (session?.user?.id) {
    try {
      const profile = await getTrainerProfile(session.user.id);
      onboardingStage = profile?.onboardingStage || null;
    } catch {
      onboardingStage = null;
    }
  }

  return <TrainerShell onboardingStage={onboardingStage}>{children}</TrainerShell>;
}
