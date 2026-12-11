import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { FEATURES } from "@/lib/features";
import SettingsClient from "@/components/settings/SettingsClient";

export default async function GymOwnerSettingsPage() {
  if (!FEATURES.gyms) {
    notFound();
  }

  const session = await auth();

  if (!session?.user || (session.user.role !== "gym-owner" && session.user.role !== "admin")) {
    redirect("/login");
  }

  return <SettingsClient />;
}