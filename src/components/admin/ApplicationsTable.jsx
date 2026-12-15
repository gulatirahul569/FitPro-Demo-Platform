"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Calendar, CheckCircle2 } from "lucide-react";
import { STAGE_LABELS } from "@/lib/trainerStageRules";

const STAGE_TABS = [
  { key: "all", label: "All" },
  { key: "applied", label: "Applied" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "interview_scheduled", label: "Interview Scheduled" },
  { key: "interview_passed", label: "Interview Passed" },
  { key: "invited", label: "Invited" },
  { key: "onboarding", label: "Onboarding" },
  { key: "rejected", label: "Rejected" },
];

function resolveStage(app) {
  if (app.stage) return app.stage;
  if (app.status === "approved") return "listed";
  if (app.status === "rejected") return "rejected";
  return "applied";
}

function stageBadgeClass(stage) {
  switch (stage) {
    case "applied":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "shortlisted":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "interview_scheduled":
      return "bg-[#86bb27]/10 text-[#86bb27] border-[#86bb27]/30";
    case "interview_passed":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "invited":
    case "onboarding":
      return "bg-[#86bb27]/10 text-[#86bb27] border-[#86bb27]/30";
    case "verified":
    case "listed":
      return "bg-green-50 text-green-800 border-green-200";
    case "rejected":
    case "suspended":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export default function ApplicationsTable({ applications }) {
  const [stageFilter, setStageFilter] = useState("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const map = { all: applications.length };
    for (const app of applications) {
      const s = resolveStage(app);
      map[s] = (map[s] || 0) + 1;
    }
    return map;
  }, [applications]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((app) => {
      const s = resolveStage(app);
      if (stageFilter !== "all" && s !== stageFilter) return false;
      if (!q) return true;
      return (
        String(app.name || "").toLowerCase().includes(q) ||
        String(app.email || "").toLowerCase().includes(q) ||
        String(app.city || "").toLowerCase().includes(q) ||
        String(app.specialization || "").toLowerCase().includes(q) ||
        String(app.applicationId || "").toLowerCase().includes(q)
      );
    });
  }, [applications, stageFilter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {STAGE_TABS.map((tab) => {
          const active = stageFilter === tab.key;
          const count = counts[tab.key] || 0;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStageFilter(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-black text-white"
                  : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-100"
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, email, city, specialization..."
          className="w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 py-2 text-sm text-black focus:border-black focus:outline-none"
        />
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3">Applicant</th>
              <th className="px-4 py-3">City / Track</th>
              <th className="px-4 py-3">Experience</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((app) => {
              const stage = resolveStage(app);
              return (
                <tr key={app._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-black">{app.name}</span>
                      {app.emailVerifiedAt && (
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-emerald-600"
                          title="Email verified"
                        />
                      )}
                    </div>
                    <div className="text-xs text-gray-500">{app.email}</div>
                    {app.applicationId && (
                      <div className="mt-0.5 font-mono text-[11px] text-gray-400">
                        {app.applicationId}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-gray-900">{app.specialization}</div>
                    <div className="text-xs text-gray-500">{app.city || "—"}</div>
                  </td>
                  <td className="px-4 py-3.5 text-gray-700">
                    {typeof app.experience === "number"
                      ? `${app.experience} yrs`
                      : app.experience || "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stageBadgeClass(stage)}`}
                    >
                      {STAGE_LABELS[stage] || stage}
                    </span>
                    {stage === "interview_scheduled" && app.interview?.at && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-gray-500">
                        <Calendar className="h-3 w-3" /> {app.interview.at}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-gray-500">
                    {app.createdAt ? new Date(app.createdAt).toLocaleDateString("en-IN") : "—"}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link
                      href={`/admin/applications/${app._id}`}
                      className="inline-flex items-center rounded-lg bg-black px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-500">
                  No applications match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {filtered.map((app) => {
          const stage = resolveStage(app);
          return (
            <Link
              key={app._id}
              href={`/admin/applications/${app._id}`}
              className="block rounded-2xl border border-gray-200 bg-white p-4 hover:border-black/20 hover:shadow-sm transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-black truncate">{app.name}</span>
                    {app.emailVerifiedAt && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" title="Email verified" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500 truncate">{app.email}</p>
                  {app.applicationId && (
                    <p className="mt-0.5 font-mono text-[11px] text-gray-400">{app.applicationId}</p>
                  )}
                </div>
                <span
                  className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stageBadgeClass(stage)}`}
                >
                  {STAGE_LABELS[stage] || stage}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-gray-400">Specialization</p>
                  <p className="mt-0.5 font-medium text-gray-900 truncate">{app.specialization}</p>
                </div>
                <div>
                  <p className="text-gray-400">City</p>
                  <p className="mt-0.5 font-medium text-gray-500">{app.city || "—"}</p>
                </div>
                <div>
                  <p className="text-gray-400">Experience</p>
                  <p className="mt-0.5 font-medium text-gray-700">
                    {typeof app.experience === "number" ? `${app.experience} yrs` : app.experience || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400">Submitted</p>
                  <p className="mt-0.5 font-medium text-gray-500">
                    {app.createdAt ? new Date(app.createdAt).toLocaleDateString("en-IN") : "—"}
                  </p>
                </div>
              </div>

              {stage === "interview_scheduled" && app.interview?.at && (
                <div className="mt-3 flex items-center gap-1 text-[11px] text-gray-500">
                  <Calendar className="h-3 w-3" /> {app.interview.at}
                </div>
              )}
            </Link>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-gray-500 text-sm">
            No applications match this filter.
          </div>
        )}
      </div>
    </div>
  );
}
