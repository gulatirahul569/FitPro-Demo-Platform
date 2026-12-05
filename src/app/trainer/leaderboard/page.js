import { auth } from "@/auth";
import { redirect } from "next/navigation";
import LeaderboardClient from "@/components/trainer/LeaderboardClient";

export default async function TrainerLeaderboardPage() {
  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    redirect("/login");
  }

  return <LeaderboardClient currentUserId={session.user.id} />;
}
