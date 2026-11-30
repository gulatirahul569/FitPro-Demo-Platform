import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/adminAuth";
import { listDemoBookings, DEMO_BOOKING_STATUSES } from "@/lib/models/demoBooking";
import BookingStatusActions from "@/components/sales/BookingStatusActions";

export const metadata = { title: "Bookings" };
export const dynamic = "force-dynamic";

const KIND_LABEL = {
  intro: "Intro session",
  "package-session": "Package session",
  demo: "Demo session",
};

const STATUS_STYLE = {
  Confirmed: "bg-green-50 text-green-700",
  Completed: "bg-teal-50 text-teal-700",
  "Declined by Trainer": "bg-red-50 text-red-700",
  Rescheduled: "bg-blue-50 text-blue-700",
  Cancelled: "bg-gray-100 text-gray-500",
  "No Show": "bg-gray-100 text-gray-500",
  "Pending Payment": "bg-amber-50 text-amber-700",
};

export default async function AdminBookingsPage({ searchParams }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  const params = await searchParams;
  const status = typeof params?.status === "string" ? params.status : "";
  const q = typeof params?.q === "string" ? params.q : "";

  const bookings = await listDemoBookings({ status, q, limit: 200 });

  const chip = (active) =>
    `rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
      active
        ? "border-black bg-black text-white"
        : "border-gray-200 bg-white text-gray-600 hover:border-black/30"
    }`;

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-black">Bookings</h1>

      <p className="mb-6 text-sm text-gray-500">
        Every demo, intro and package session. {bookings.length} shown.
      </p>

      <form className="mb-4" action="/admin/bookings">
        {status && <input type="hidden" name="status" value={status} />}

        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search customer, trainer, phone or booking ID"
          className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm focus:border-black focus:outline-none sm:w-96"
        />
      </form>

      <div className="mb-6 flex flex-wrap gap-2">
        <Link href={q ? `/admin/bookings?q=${encodeURIComponent(q)}` : "/admin/bookings"} className={chip(!status)}>
          All
        </Link>

        {DEMO_BOOKING_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/bookings?status=${encodeURIComponent(s)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={chip(status === s)}
          >
            {s}
          </Link>
        ))}
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-14 text-center text-sm text-gray-400">
          No bookings found.
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b.bookingId} className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-black">{b.customerName}</p>

                  <p className="mt-1 text-xs text-gray-500">
                    {KIND_LABEL[b.kind] || "Demo session"}
                    {b.attemptNumber ? ` · trainer attempt ${b.attemptNumber}` : ""} · {b.bookingId} ·{" "}
                    <Link href={`/sales/leads/${b.leadId}`} className="font-medium underline">
                      Lead {b.leadId}
                    </Link>
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    STATUS_STYLE[b.status] || "bg-yellow-50 text-yellow-700"
                  }`}
                >
                  {b.status}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-gray-600 sm:grid-cols-4">
                <p>
                  Trainer: <span className="font-medium text-black">{b.trainerName}</span>
                </p>

                <p>
                  {b.date} · {b.time}
                </p>

                <p>
                  Payment: <span className="font-medium text-black">{b.paymentStatus}</span>
                </p>

                <p>{b.customerPhone}</p>
              </div>

              <BookingStatusActions booking={b} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
