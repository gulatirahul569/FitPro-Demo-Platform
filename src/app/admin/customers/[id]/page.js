import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { requireAdmin } from "@/lib/adminAuth";
import { FEATURES } from "@/lib/features";
import { getCustomerTimeline } from "@/lib/models/customer";
import { fmtDateTime } from "@/components/sales/format";
import { rupees } from "@/lib/models/revenue";
import CustomerOverrideActions from "@/components/admin/CustomerOverrideActions";

export const metadata = { title: "Customer Timeline" };
export const dynamic = "force-dynamic";

export default async function AdminCustomerDetailPage({ params }) {
  if (!FEATURES.customerOnboarding) notFound();

  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  const { id } = await params;
  const timeline = await getCustomerTimeline(id, admin);
  if (!timeline) notFound();

  const { customer, leads, enrollments, bookings, audits } = timeline;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/customers"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-black"
      >
        <ArrowLeft size={16} /> Back to customers
      </Link>

      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-black">{customer.fullName}</h1>
            <p className="mt-1 text-sm text-gray-500">
              {customer.customerId} · {customer.phoneE164 || customer.phone} · {customer.email}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
              Verification: {customer.verification || "not verified"}
            </span>
            {customer.refundedFlag && (
              <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                Refunded Before
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-gray-400">DOB</p>
            <p className="font-medium text-black">{customer.dob}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Aadhaar Last 4</p>
            <p className="font-medium text-black">{customer.aadhaarLast4 ? `${customer.aadhaarLast4} (${customer.aadhaarMasked})` : "Not collected"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Gender / Goal</p>
            <p className="font-medium text-black">{customer.gender} · {customer.goal}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-gray-400">Address</p>
            <p className="font-medium text-black">{customer.address} (PIN {customer.pinCode})</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Emergency Contact</p>
            <p className="font-medium text-black">
              {customer.emergencyContact?.name} · {customer.emergencyContact?.phone}
            </p>
          </div>
          {customer.healthNotes && (
            <div className="sm:col-span-3">
              <p className="text-xs text-gray-400">Health / Injury Notes</p>
              <p className="mt-1 text-gray-700">{customer.healthNotes}</p>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-3 border-t border-gray-100 pt-5">
          {customer.aadhaarFileId && (
            <a
              href={`/api/files/${encodeURIComponent(customer.aadhaarFileId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-black hover:border-black"
            >
              <FileText size={14} /> Download Aadhaar Offline ZIP
            </a>
          )}
          {customer.aadhaarPhotoFileId && (
            <a
              href={`/api/files/${encodeURIComponent(customer.aadhaarPhotoFileId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-black hover:border-black"
            >
              <FileText size={14} /> View Aadhaar Photo
            </a>
          )}
        </div>
      </div>

      <CustomerOverrideActions
        customerId={customer.customerId}
        currentDob={customer.dob}
        currentLast4={customer.aadhaarLast4}
        currentName={customer.fullName}
        leads={leads}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold text-black">Packages &amp; Enrollments ({enrollments.length})</h2>
          {enrollments.length === 0 ? (
            <p className="text-sm text-gray-400">No main-package enrollments yet.</p>
          ) : (
            <div className="space-y-3">
              {enrollments.map((e) => (
                <div key={e.enrollmentId} className="rounded-xl border border-gray-200 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-black">{e.packageName} ({e.enrollmentId})</p>
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium">{e.status}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Lead {e.leadId} · Paid {rupees(e.amount)} · Trainer: {e.trainerName || "—"} · Sessions {e.sessionsUsed}/{e.sessionsTotal}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold text-black">Leads &amp; Sessions ({leads.length} leads / {bookings.length} sessions)</h2>
          <div className="space-y-2 text-sm">
            {leads.map((l) => (
              <div key={l.leadId} className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2">
                <Link href={`/sales/leads/${l.leadId}`} className="font-medium underline">
                  {l.leadId} — {l.packageName}
                </Link>
                <span className="text-xs text-gray-500">{l.status} · {fmtDateTime(l.createdAt)}</span>
              </div>
            ))}
          </div>
          {bookings.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-gray-100 pt-4 text-xs">
              {bookings.map((b) => (
                <div key={b.bookingId} className="flex items-center justify-between text-gray-600">
                  <span>{b.date} {b.time} · {b.kind} · {b.trainerName}</span>
                  <span className="font-medium">{b.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="mb-3 text-lg font-semibold text-black">Audit Trail</h2>
        {audits.length === 0 ? (
          <p className="text-sm text-gray-400">No audit entries yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {audits.map((a, i) => (
              <div key={i} className="flex items-center justify-between border-b border-gray-100 py-2 last:border-0">
                <span>
                  <span className="font-semibold text-black">{a.action}</span> by {a.actorName || a.actorId}
                  {a.reason ? ` — ${a.reason}` : ""}
                </span>
                <span className="text-gray-400">{fmtDateTime(a.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
