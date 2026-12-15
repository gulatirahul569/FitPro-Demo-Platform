"use client";

import { useMemo, useState } from "react";
import { Search, Calendar, Clock } from "lucide-react";

const statusFilters = [
  "",
  "pending",
  "confirmed",
  "completed",
  "cancelled",
];

const statusStyles = {
  pending: "bg-yellow-50 text-yellow-700",
  confirmed: "bg-blue-50 text-blue-700",
  completed: "bg-green-50 text-green-700",
  cancelled: "bg-gray-100 text-gray-500",
};

export default function AdminBookingsTable({ bookings }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = useMemo(() => {
    return bookings.filter((booking) => {
      const matchesQuery =
        booking.userName?.toLowerCase().includes(query.toLowerCase()) ||
        booking.trainerName?.toLowerCase().includes(query.toLowerCase());

      const matchesStatus = statusFilter
        ? booking.status === statusFilter
        : true;

      return matchesQuery && matchesStatus;
    });
  }, [bookings, query, statusFilter]);

  return (
    <div>
      {/* Search and status filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by client or trainer name..."
            className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all text-sm"
          />
        </div>

        {/* Mobile-safe horizontal scrolling filters */}
        <div className="overflow-x-auto -mx-1 sm:mx-0">
          <div className="flex gap-2 w-max px-1 sm:flex-wrap sm:w-auto sm:px-0">
            {statusFilters.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`shrink-0 px-3 py-2 rounded-lg text-xs font-medium capitalize transition-colors ${statusFilter === status ? "bg-black text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >
                {status || "All"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-12 text-center text-gray-500 text-sm">
          No bookings match your search.
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-2xl border border-gray-200 overflow-hidden">
            {/* Desktop headers */}
            <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-medium text-gray-500 uppercase tracking-wide">
              <div className="col-span-3">Client</div>
              <div className="col-span-3">Trainer</div>
              <div className="col-span-2">Type</div>
              <div className="col-span-2">Date &amp; Time</div>
              <div className="col-span-2">Status</div>
            </div>

            <div className="divide-y divide-gray-100">
              {filtered.map((booking) => (
                <div
                  key={booking._id}
                  className="grid grid-cols-1 md:grid-cols-12 border-b border-black/20 gap-4 md:gap-4 px-4 sm:px-6 py-4 hover:bg-gray-50 transition-colors items-center"
                >
                  {/* Client */}
                  <div className="md:col-span-3 flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center text-xs font-semibold shrink-0">
                      {booking.userName?.charAt(0)?.toUpperCase() || "U"}
                    </div>

                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-1 md:hidden">
                        Client
                      </p>

                      <p className="font-medium text-black text-sm truncate">
                        {booking.userName || "Unknown Client"}
                      </p>

                      <p className="text-xs text-gray-500 truncate">
                        {booking.userEmail || "No email"}
                      </p>
                    </div>
                  </div>

                  {/* Trainer */}
                  <div className="md:col-span-3 flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center text-xs font-semibold shrink-0">
                      {booking.trainerName?.charAt(0)?.toUpperCase() || "T"}
                    </div>

                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-1 md:hidden">
                        Trainer
                      </p>

                      <p className="text-sm text-gray-700 truncate">
                        {booking.trainerName || "Unknown Trainer"}
                      </p>
                    </div>
                  </div>

                  {/* Type and date/time */}
                  <div className="grid grid-cols-2 gap-4 md:contents">
                    <div className="md:col-span-2">
                      <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-1 md:hidden">
                        Type
                      </p>

                      <span className="inline-flex text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {booking.type === "demo" ? "Free Demo" : "Paid Session"}
                      </span>
                    </div>

                    <div className="md:col-span-2">
                      <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-1 md:hidden">
                        Date &amp; Time
                      </p>

                      <div className="text-sm text-gray-500 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                        <span className="flex items-center gap-1">
                          <Calendar size={12} />
                          {booking.date}
                        </span>

                        <span className="flex items-center gap-1">
                          <Clock size={12} />
                          {booking.time}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status */}
                  <div className="md:col-span-2">
                    <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-1 md:hidden">
                      Status
                    </p>

                    <span
                      className={`inline-flex text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusStyles[booking.status] || statusStyles.pending}`}
                    >
                      {booking.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {filtered.map((booking) => (
              <div
                key={booking._id}
                className="rounded-2xl border border-gray-200 bg-white p-4 hover:border-black/20 hover:shadow-sm transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center text-xs font-semibold shrink-0">
                      {booking.userName?.charAt(0)?.toUpperCase() || "U"}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-black text-sm truncate">
                        {booking.userName || "Unknown Client"}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {booking.userEmail || "No email"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusStyles[booking.status] || statusStyles.pending}`}
                  >
                    {booking.status}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-gray-400">Trainer</p>
                    <p className="mt-0.5 font-medium text-gray-700 truncate">{booking.trainerName || "Unknown Trainer"}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Type</p>
                    <p className="mt-0.5 font-medium text-gray-700">{booking.type === "demo" ? "Free Demo" : "Paid Session"}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Date</p>
                    <p className="mt-0.5 font-medium text-gray-500 flex items-center gap-1"><Calendar size={12} /> {booking.date}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Time</p>
                    <p className="mt-0.5 font-medium text-gray-500 flex items-center gap-1"><Clock size={12} /> {booking.time}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}