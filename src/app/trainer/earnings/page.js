import { auth } from "@/auth";
import { redirect } from "next/navigation";
import EarningsClient from "@/components/trainer/EarningsClient";

export default async function TrainerEarningsPage() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-black">Earnings &amp; Payouts</h1>
        <p className="mt-1 text-sm text-gray-500">
          Track session earnings, amounts due, and payout history.
        </p>
      </div>

      <EarningsClient />
    </div>
  );
}
