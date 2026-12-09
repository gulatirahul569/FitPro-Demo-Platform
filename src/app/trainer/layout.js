import { auth } from "@/auth";
import { getTrainerOnboardingStage } from "@/lib/models/trainerProfile";
import TrainerShell from "@/components/trainer/TrainerShell";

export default async function TrainerLayout({ children }) {
  const session = await auth();
  let onboardingStage = null;

  if (session?.user?.id) {
    try {
      onboardingStage = await getTrainerOnboardingStage(session.user.id);
    } catch {
      onboardingStage = null;
    }
  }

  return <TrainerShell onboardingStage={onboardingStage}>{children}</TrainerShell>;
}
