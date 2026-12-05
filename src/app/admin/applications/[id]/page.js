import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileText, Mail, MapPin, Phone, User } from "lucide-react";
import { getTrainerApplicationById } from "@/lib/models/trainerApplication";
import { STAGE_LABELS } from "@/lib/trainerStageRules";
import ApplicationActions from "@/components/admin/ApplicationActions";

function resolveStage(app) {
  if (app.stage) return app.stage;
  if (app.status === "approved") return "listed";
  if (app.status === "rejected") return "rejected";
  return "applied";
}

export default async function ApplicationDetailsPage({ params }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    redirect("/login");
  }

  const { id } = await params;
  const application = await getTrainerApplicationById(id);
  if (!application) notFound();

  const stage = resolveStage(application);
  const resumeFileId = application.files?.resumeFileId || null;
  const certFileIds = application.files?.certificationFileIds || [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/applications"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Recruitment Pipeline
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-black">{application.name}</h1>
            <p className="mt-1 text-sm text-gray-500">
              {application.applicationId || application._id} · Applied{" "}
              {application.createdAt
                ? new Date(application.createdAt).toLocaleString("en-IN")
                : "—"}
            </p>
          </div>
          <span className="rounded-full border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-black">
            Stage: {STAGE_LABELS[stage] || stage}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-5">
            <h2 className="text-base font-bold text-black">Applicant Profile</h2>

            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 text-gray-400" />
                <div>
                  <div className="text-xs text-gray-500">Email</div>
                  <div className="font-medium text-black flex items-center gap-1.5">
                    {application.email}
                    {application.emailVerifiedAt && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 text-gray-400" />
                <div>
                  <div className="text-xs text-gray-500">Phone</div>
                  <div className="font-medium text-black">
                    {application.phoneE164 || application.phone || "—"}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-gray-400" />
                <div>
                  <div className="text-xs text-gray-500">City</div>
                  <div className="font-medium text-black">{application.city || "—"}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 text-gray-400" />
                <div>
                  <div className="text-xs text-gray-500">Gender &amp; Experience</div>
                  <div className="font-medium text-black">
                    {application.gender || "—"} ·{" "}
                    {typeof application.experience === "number"
                      ? `${application.experience} years`
                      : application.experience || "—"}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-4 text-sm space-y-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Specialization
                </div>
                <p className="mt-1 font-medium text-black">{application.specialization || "—"}</p>
              </div>
              {application.certification && (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Listed Certifications
                  </div>
                  <p className="mt-1 text-gray-800">{application.certification}</p>
                </div>
              )}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Coaching Bio
                </div>
                <p className="mt-1 whitespace-pre-line text-gray-800">{application.bio || "—"}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-black">Private Documents</h2>
            <p className="text-xs text-gray-500">
              All document views are served through protected endpoints and recorded in audit logs.
            </p>
            <div className="flex flex-wrap gap-3">
              {resumeFileId ? (
                <a
                  href={`/api/files/${encodeURIComponent(resumeFileId)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2 text-xs font-semibold text-black hover:bg-gray-100"
                >
                  <FileText className="h-4 w-4" /> View Resume PDF
                </a>
              ) : (
                <span className="text-xs text-gray-400">No private resume file attached.</span>
              )}

              {certFileIds.map((fileId, idx) => (
                <a
                  key={fileId}
                  href={`/api/files/${encodeURIComponent(fileId)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2 text-xs font-semibold text-black hover:bg-gray-100"
                >
                  <FileText className="h-4 w-4" /> Certificate #{idx + 1}
                </a>
              ))}
            </div>
          </div>

          {Array.isArray(application.history) && application.history.length > 0 && (
            <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
              <h2 className="text-base font-bold text-black">Stage History</h2>
              <div className="space-y-2 text-xs">
                {application.history.map((item, idx) => (
                  <div
                    key={`${item.action}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2"
                  >
                    <div>
                      <span className="font-semibold text-black">{item.action}</span>
                      {item.to && (
                        <span className="text-gray-600">
                          {" "}
                          ({item.from || "start"} → {item.to})
                        </span>
                      )}
                      {item.note && <div className="text-gray-500 mt-0.5">{item.note}</div>}
                    </div>
                    <div className="text-gray-400">
                      {item.byName || item.by} ·{" "}
                      {item.at ? new Date(item.at).toLocaleString("en-IN") : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <ApplicationActions application={application} />
        </div>
      </div>
    </div>
  );
}
