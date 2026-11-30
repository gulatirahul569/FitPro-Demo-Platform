import { auth } from "../../../auth";
import { redirect } from "next/navigation";
import { CheckCircle2, CalendarCheck, Clock3 } from "lucide-react";
import { getDb } from "@/lib/db";

export const metadata = { title: "Earnings" };

const WAITING = ["Waiting for Trainer", "Waiting for Customer", "Pending Payment"];

export default async function TrainerEarningsPage() {
  const session = await auth();

  if (
    !session?.user ||
    (session.user.role !== "trainer" && session.user.role !== "admin")
  ) {
    redirect("/login");
  }

  const db = await getDb();

  const bookings = await db
    .collection("demoBookings")
    .find({ trainerId: session.user.id })
    .project({ status: 1, date: 1 })
    .toArray();

  const month = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);

  const completed = bookings.filter((b) => b.status === "Completed");
  const completedThisMonth = completed.filter((b) => (b.date || "").startsWith(month)).length;
  const confirmed = bookings.filter((b) => b.status === "Confirmed").length;
  const waiting = bookings.filter((b) => WAITING.includes(b.status)).length;

  const cards = [
    { label: "Completed this month", value: completedThisMonth, icon: CheckCircle2 },
    { label: "Completed in total", value: completed.length, icon: CalendarCheck },
    { label: "Confirmed upcoming", value: confirmed, icon: Clock3 },
    { label: "Waiting for your response", value: waiting, icon: Clock3 },
  ];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-black">Earnings</h1>

      <p className="mb-8 text-sm text-gray-500">
        Your completed sessions. Payout amounts are managed by the FitPro team.
      </p>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div key={card.label} className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
                <Icon size={20} className="text-black" />
              </div>

              <p className="text-2xl font-bold text-black">{card.value}</p>

              <p className="text-sm text-gray-500">{card.label}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
