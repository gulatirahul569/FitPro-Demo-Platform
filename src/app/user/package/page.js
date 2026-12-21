import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FEATURES } from "@/lib/features";
import { hasVerifiedEmail } from "@/lib/models/emailVerification";
import { getMyPackage } from "@/lib/models/myPackage";
import VerifyEmail from "./VerifyEmail";

function Card({ title, empty, children }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6">
      <h2 className="mb-3 text-lg font-semibold text-black">{title}</h2>
      {children?.length ? (
        <div className="divide-y divide-gray-100 text-sm text-gray-700">{children}</div>
      ) : (
        <p className="text-sm text-gray-500">{empty}</p>
      )}
    </div>
  );
}

const Row = ({ label, value }) => (
  <div className="flex justify-between gap-4 py-2">
    <span className="text-gray-500">{label}</span>
    <span className="text-right font-medium text-black">{value || "-"}</span>
  </div>
);

export default async function MyPackagePage({ searchParams }) {
  if (!FEATURES.customerPackagePage) redirect("/user/dashboard");

  const user = (await auth())?.user;
  if (!user?.id) redirect("/login");
  if (user.role !== "user") redirect("/");

  if (!(await hasVerifiedEmail(user))) {
    const { verify } = await searchParams;
    return <VerifyEmail email={user.email} token={verify || ""} />;
  }

  const { profile, leads, bookings, enrollments } = await getMyPackage(user.email);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-black">My Package</h1>

      <Card title="My details" empty="No onboarding details yet.">
        {profile
          ? [
              ["Name", profile.fullName],
              ["Phone", profile.phoneE164 || profile.phone],
              ["Address", [profile.address, profile.pinCode].filter(Boolean).join(", ")],
              ["Goal", profile.goal],
              ["Health notes", profile.healthNotes],
              ["Emergency contact", [profile.emergencyContact?.name, profile.emergencyContact?.phone].filter(Boolean).join(", ")],
            ].map(([label, value]) => <Row key={label} label={label} value={value} />)
          : null}
      </Card>

      <Card title="Packages" empty="No packages found for this email.">
        {enrollments.map((e) => (
          <Row
            key={e.enrollmentId}
            label={`${e.packageName} (${e.status})`}
            value={`${e.sessionsUsed || 0} of ${e.sessionsTotal} sessions used${e.trainerName ? `, ${e.trainerName}` : ""}`}
          />
        ))}
      </Card>

      <Card title="Requests" empty="No requests found.">
        {leads.map((l) => (
          <Row
            key={l.leadId}
            label={l.packageName || "Demo request"}
            value={l.onboardingStatus === "complete" ? "Onboarding complete" : "Onboarding not completed"}
          />
        ))}
      </Card>

      <Card title="Bookings" empty="No bookings yet.">
        {bookings.map((b) => (
          <Row
            key={b.bookingId}
            label={`${b.date} at ${b.time}`}
            value={[b.trainerName, b.status].filter(Boolean).join(", ")}
          />
        ))}
      </Card>
    </div>
  );
}
