import { auth } from "@/auth";
import { redirect } from "next/navigation";
import AdminPayoutsClient from "@/components/admin/AdminPayoutsClient";
import { listAllPayouts } from "@/lib/models/payout";

export default async function AdminPayoutsPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    redirect("/login");
  }

  const payouts = await listAllPayouts();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-black">Trainer Payouts</h1>
        <p className="mt-1 text-sm text-gray-500">
          Review, approve, and mark trainer session and monthly payouts as paid.
        </p>
      </div>

      <AdminPayoutsClient initialPayouts={payouts} />
    </div>
  );
}
