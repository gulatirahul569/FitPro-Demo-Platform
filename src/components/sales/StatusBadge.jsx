const STYLES = {
  "New Request": "bg-blue-50 text-blue-700",
  Contacting: "bg-yellow-50 text-yellow-700",
  "Availability Check": "bg-wellness/10 text-wellness-dark",
  "Demo Pending": "bg-wellness/15 text-wellness-dark",
  "Pending Payment": "bg-amber-50 text-amber-700",
  "Demo Confirmed": "bg-wellness text-white",
  "Demo Completed": "bg-wellness-dark text-white",
  "Intro Scheduled": "bg-wellness/10 text-wellness-dark",
  "Awaiting Feedback": "bg-fuchsia-50 text-fuchsia-700",
  "Trainer Change": "bg-rose-50 text-rose-700",
  "Package Active": "bg-emerald-50 text-emerald-700",
  "Refund Review": "bg-red-50 text-red-700",
  Refunded: "bg-slate-100 text-slate-600",

  // Package (enrollment) statuses
  Trial: "bg-yellow-50 text-yellow-700",
  Active: "bg-emerald-50 text-emerald-700",
  Completed: "bg-teal-50 text-teal-700",
  Cancelled: "bg-gray-100 text-gray-600",
  "Converted / Closed": "bg-gray-100 text-gray-600",
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
        STYLES[status] || "bg-gray-100 text-gray-600"
      }`}
    >
      {status}
    </span>
  );
}