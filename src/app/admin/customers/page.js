import { redirect, notFound } from "next/navigation";
import { requireAdmin } from "@/lib/adminAuth";
import { FEATURES } from "@/lib/features";
import { listPossibleMatches } from "@/lib/models/customer";
import CustomerLookupAndMatches from "@/components/admin/CustomerLookupAndMatches";

export const metadata = { title: "Customers" };
export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  if (!FEATURES.customerOnboarding) notFound();

  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  const initialMatches = await listPossibleMatches();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-black">Customers &amp; Identity Lookup</h1>
        <p className="mt-1 text-sm text-gray-500">
          Look up verified customers and resolve possible identity collisions.
        </p>
      </div>

      <CustomerLookupAndMatches initialMatches={initialMatches} />
    </div>
  );
}
