"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, CheckCircle2, Copy, Loader2, Send, UserPlus, XCircle } from "lucide-react";

function resolveStage(app) {
  if (app.stage) return app.stage;
  if (app.status === "approved") return "listed";
  if (app.status === "rejected") return "rejected";
  return "applied";
}

export default function ApplicationActions({ application }) {
  const router = useRouter();
  const stage = resolveStage(application);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [inviteResult, setInviteResult] = useState(null);
  const [upgradePrompt, setUpgradePrompt] = useState(null);

  const [shortlistNote, setShortlistNote] = useState("");
  const [interviewAt, setInterviewAt] = useState(application.interview?.at || "");
  const [interviewMode, setInterviewMode] = useState(application.interview?.mode || "video");
  const [interviewer, setInterviewer] = useState(application.interview?.interviewer || "");
  const [notes, setNotes] = useState(application.interview?.notes || application.adminNote || "");
  const [scorecard, setScorecard] = useState({
    communication: application.interview?.scorecard?.communication || 4,
    technical: application.interview?.scorecard?.technical || 4,
    professionalism: application.interview?.scorecard?.professionalism || 4,
  });
  const [rejectReason, setRejectReason] = useState(application.rejectedReason || "");

  async function patchPipeline(payload, okText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/applications/${application._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      setMessage(okText || "Updated.");
      router.refresh();
    } catch {
      setError("Network error while updating application.");
    } finally {
      setBusy(false);
    }
  }

  async function handleInvite(confirmUpgrade = false) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/applications/${application._id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmUpgrade }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invite failed.");
        return;
      }
      if (data.requiresUpgradeConfirm) {
        setUpgradePrompt(data.existingUser);
        return;
      }
      setUpgradePrompt(null);
      setInviteResult(data);
      setMessage(
        data.upgradedExisting
          ? "Existing user upgraded to trainer and invite email sent."
          : "Trainer account created and invite email sent."
      );
      router.refresh();
    } catch {
      setError("Network error while sending invite.");
    } finally {
      setBusy(false);
    }
  }

  function copyInviteUrl() {
    if (inviteResult?.inviteUrl && navigator.clipboard) {
      navigator.clipboard.writeText(inviteResult.inviteUrl);
      setMessage("Set-password link copied to clipboard.");
    }
  }

  const canReject = ["applied", "shortlisted", "interview_scheduled", "interview_passed"].includes(
    stage
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-bold text-black">Pipeline Actions</h2>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            {message}
          </div>
        )}

        {stage === "applied" && (
          <div className="space-y-3">
            <input
              type="text"
              value={shortlistNote}
              onChange={(e) => setShortlistNote(e.target.value)}
              placeholder="Optional shortlist note..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                patchPipeline(
                  { action: "shortlist", note: shortlistNote },
                  "Applicant shortlisted."
                )
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Shortlist Applicant
            </button>
          </div>
        )}

        {(stage === "shortlisted" || stage === "interview_scheduled") && (
          <div className="space-y-3 border-t border-gray-100 pt-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              {stage === "interview_scheduled" ? "Reschedule Interview" : "Schedule Interview"}
            </div>
            <input
              type="text"
              value={interviewAt}
              onChange={(e) => setInterviewAt(e.target.value)}
              placeholder="e.g., 2026-06-15 11:00 AM IST"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
            />
            <select
              value={interviewMode}
              onChange={(e) => setInterviewMode(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
            >
              <option value="video">Video Call</option>
              <option value="call">Phone Call</option>
              <option value="in_person">In Person</option>
            </select>
            <input
              type="text"
              value={interviewer}
              onChange={(e) => setInterviewer(e.target.value)}
              placeholder="Interviewer name"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                patchPipeline(
                  {
                    action: "schedule_interview",
                    at: interviewAt,
                    mode: interviewMode,
                    interviewer,
                    notes,
                  },
                  "Interview scheduled and email sent to applicant."
                )
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              <Calendar className="h-3.5 w-3.5" />
              {stage === "interview_scheduled" ? "Update Interview" : "Schedule Interview"}
            </button>
          </div>
        )}

        {stage === "interview_scheduled" && (
          <div className="space-y-3 border-t border-gray-100 pt-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Interview Evaluation
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Interview observations, demo feedback, strengths..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
            />
            <div className="grid grid-cols-3 gap-2 text-xs">
              {["communication", "technical", "professionalism"].map((metric) => (
                <div key={metric}>
                  <label className="block text-[11px] capitalize text-gray-500">{metric}</label>
                  <select
                    value={scorecard[metric]}
                    onChange={(e) =>
                      setScorecard((prev) => ({ ...prev, [metric]: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-black"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  patchPipeline({ action: "save_notes", notes, scorecard }, "Interview notes saved.")
                }
                className="flex-1 rounded-xl border border-gray-300 py-2 text-xs font-semibold text-black hover:bg-gray-50"
              >
                Save Notes
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  patchPipeline(
                    { action: "pass", notes, scorecard },
                    "Marked as Interview Passed."
                  )
                }
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Pass Interview
              </button>
            </div>
          </div>
        )}

        {(stage === "interview_passed" || stage === "invited") && (
          <div className="space-y-3 border-t border-gray-100 pt-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Trainer Account Invitation
            </div>
            <p className="text-xs text-gray-600">
              Creates the trainer account at the onboarding stage and generates a single-use 72-hour
              set-password link.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleInvite(false)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {stage === "invited" ? "Regenerate Invite Link" : "Invite to Onboard"}
            </button>

            {upgradePrompt && (
              <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <UserPlus className="h-4 w-4" /> Existing customer account found
                </div>
                <p>
                  {upgradePrompt.email} already exists with role{" "}
                  <span className="font-semibold">{upgradePrompt.role}</span>. Confirm upgrading this
                  account to Trainer?
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleInvite(true)}
                    className="flex-1 rounded-lg bg-black py-1.5 font-semibold text-white hover:bg-gray-800"
                  >
                    Confirm Upgrade
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpgradePrompt(null)}
                    className="flex-1 rounded-lg border border-gray-300 bg-white py-1.5 font-semibold text-black"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {inviteResult?.inviteUrl && (
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
                <div className="font-semibold text-emerald-900">One-time Set-Password Link</div>
                <div className="break-all rounded bg-white p-2 font-mono text-[11px] text-gray-800 border border-emerald-200">
                  {inviteResult.inviteUrl}
                </div>
                <button
                  type="button"
                  onClick={copyInviteUrl}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Invite Link
                </button>
              </div>
            )}
          </div>
        )}

        {canReject && (
          <div className="space-y-2 border-t border-gray-100 pt-3">
            <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500">
              Reject Application (30-day reapply cooldown)
            </label>
            <textarea
              rows={2}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason shown in notes and decision log..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-black"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                patchPipeline(
                  { action: "reject", reason: rejectReason },
                  "Application rejected."
                )
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject Applicant
            </button>
          </div>
        )}

        {stage === "rejected" && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            Rejected{application.rejectedReason ? `: ${application.rejectedReason}` : "."}
          </div>
        )}
      </div>
    </div>
  );
}
