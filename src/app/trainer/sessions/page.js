import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { Calendar, MapPin, Phone, MessageCircle, Navigation, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import DemoBookingActions from "@/components/trainers/DemoBookingActions";
import { getSelectableSlots } from "@/lib/preferredSlots";
import { getTrainerSchedule } from "@/lib/models/trainerProfile";

export const metadata = { title: "Sessions" };

const TZ = "Asia/Kolkata";

function fmt12(time) {
  if (!time) return "";
  const [h, m] = String(time).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const period = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

function kindLabel(booking) {
  if (booking.kind === "intro") {
    return booking.attemptNumber ? `Intro (Attempt ${booking.attemptNumber})` : "Intro Session";
  }
  if (booking.kind === "package-session") return "Package Session";
  return "Demo Session";
}

export default async function TrainerSessionsPage({ searchParams }) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    redirect("/login");
  }

  const sp = await searchParams;
  const tab = sp?.tab || "needs_response";
  const page = Math.max(1, Number(sp?.page || 1));
  const limit = 100;
  const skip = (page - 1) * limit;

  const db = await getDb();
  const trainerId = session.user.id;
  const schedule = await getTrainerSchedule(trainerId);

  let filter = { trainerId };
  let sort = { date: 1, time: 1 };

  if (tab === "needs_response") {
    filter.status = { $in: ["Waiting for Trainer", "Reschedule Requested"] };
  } else if (tab === "upcoming") {
    filter.status = "Confirmed";
    // Show future confirmed sessions
  } else if (tab === "past") {
    filter.status = { $in: ["Completed", "Cancelled", "No Show", "Declined by Trainer"] };
    sort = { date: -1, time: -1 };
  }

  const [rawBookings, total] = await Promise.all([
    db.collection("demoBookings").find(filter).sort(sort).skip(skip).limit(limit).toArray(),
    db.collection("demoBookings").countDocuments(filter),
  ]);

  const parsed = JSON.parse(JSON.stringify(rawBookings));

  // Load slot options for non-final sessions
  const leadIds = [...new Set(parsed.filter((b) => !["Completed", "Cancelled", "No Show", "Declined by Trainer"].includes(b.status) && b.kind !== "package-session").map((b) => b.leadId))];
  const leads = await db.collection("leads").find({ leadId: { $in: leadIds } }).project({ leadId: 1, slots: 1 }).toArray();
  const slotsByLead = new Map(leads.map((l) => [l.leadId, l.slots || []]));

  // Busy slots for rescheduling
  const busy = parsed.filter((b) => ["Confirmed", "Completed"].includes(b.status)).map((b) => ({ date: b.date, time: b.time }));

  const bookings = parsed.map((b) => ({
    ...b,
    trainerSchedule: schedule,
    slotOptions: ["Completed", "Cancelled", "No Show", "Declined by Trainer"].includes(b.status) || b.kind === "package-session"
      ? []
      : getSelectableSlots(slotsByLead.get(b.leadId), { exclude: [{ date: b.date, time: b.time }, ...busy] }),
  }));

  const tabs = [
    { key: "needs_response", label: "Needs Response", icon: AlertCircle },
    { key: "upcoming", label: "Upcoming", icon: Calendar },
    { key: "past", label: "Past", icon: Clock },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-black">Sessions</h1>
        <div className="flex rounded-xl border border-gray-200 bg-white p-1">
          {tabs.map((t) => (
            <a
              key={t.key}
              href={`?tab=${t.key}`}
              className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                tab === t.key ? "bg-black text-white" : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <t.icon size={14} />
              {t.label}
            </a>
          ))}
        </div>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
            <Calendar size={24} />
          </div>
          <p className="mt-4 text-sm text-gray-500">No sessions found in this category.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-2">
          {bookings.map((b) => (
            <SessionCard key={b.bookingId} booking={b} />
          ))}
        </div>
      )}

      {total > limit && (
        <div className="flex items-center justify-center gap-4 pt-4">
          <a
            href={`?tab=${tab}&page=${page - 1}`}
            className={`rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium ${
              page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-gray-50"
            }`}
          >
            Previous
          </a>
          <span className="text-sm text-gray-500">Page {page}</span>
          <a
            href={`?tab=${tab}&page=${page + 1}`}
            className={`rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium ${
              skip + limit >= total ? "pointer-events-none opacity-40" : "hover:bg-gray-50"
            }`}
          >
            Next
          </a>
        </div>
      )}
    </div>
  );
}

function SessionCard({ booking }) {
  const isPast = ["Completed", "Cancelled", "No Show", "Declined by Trainer"].includes(booking.status);
  const cleanPhone = String(booking.customerPhone || "").replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${cleanPhone}`;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.address || "")}`;

  return (
    <div className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold text-black">{booking.customerName}</h3>
          <div className="mt-1 flex items-center gap-2">
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gray-600">
              {kindLabel(booking)}
            </span>
            <span className="text-[11px] text-gray-400 font-mono">{booking.bookingId}</span>
          </div>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-y-3 sm:grid-cols-2 sm:gap-x-4">
        <div className="flex items-center gap-2.5 text-sm text-gray-700">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Calendar size={16} />
          </div>
          <div>
            <div className="font-semibold">{booking.date}</div>
            <div className="text-xs text-gray-500">{fmt12(booking.time)}</div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-sm text-gray-700">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <MapPin size={16} />
          </div>
          <div className="min-w-0">
            <div className="truncate font-medium">{booking.address || "No address"}</div>
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-emerald-700 hover:underline">
              Open Maps
            </a>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <a
          href={`tel:${booking.customerPhone}`}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
        >
          <Phone size={16} /> Call
        </a>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
        >
          <MessageCircle size={16} /> WhatsApp
        </a>
      </div>

      {booking.notes && (
        <div className="mt-4 rounded-xl bg-gray-50 p-3 text-xs text-gray-600 italic">
          &ldquo;{booking.notes}&rdquo;
        </div>
      )}

      {!isPast && <DemoBookingActions booking={booking} />}
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    "Confirmed": "bg-green-50 text-green-700 border-green-200",
    "Completed": "bg-teal-50 text-teal-700 border-teal-200",
    "Declined by Trainer": "bg-red-50 text-red-700 border-red-200",
    "Cancelled": "bg-gray-100 text-gray-500 border-gray-200",
    "No Show": "bg-gray-100 text-gray-500 border-gray-200",
    "Waiting for Trainer": "bg-amber-50 text-amber-700 border-amber-200",
    "Reschedule Requested": "bg-blue-50 text-blue-700 border-blue-200",
  };

  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${styles[status] || "bg-yellow-50 text-yellow-700 border-yellow-200"}`}>
      {status}
    </span>
  );
}
