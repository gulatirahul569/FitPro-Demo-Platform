import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { listTrainerApplications } from "@/lib/models/trainerApplication";
import ApplicationsTable from "@/components/admin/ApplicationsTable";

export default async function ApplicationsPage() {
  const session = await auth();

  if (!session?.user || session.user.role !== "admin") {
    redirect("/login");
  }

  const applications = await listTrainerApplications();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-black">Trainer Recruitment Pipeline</h1>
        <p className="mt-1 text-gray-500">
          Review verified applications, schedule interviews, and invite approved trainers.
        </p>
      </div>

      <ApplicationsTable applications={applications || []} />
    </div>
  );
}
