import { Suspense } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";

async function SuccessContent({ searchParams }) {
  const sp = await searchParams;
  const email = sp?.email || "";
  const id = sp?.id || "";

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <MailCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold text-black">Check your inbox</h1>
        <p className="text-sm text-gray-600">
          We&apos;ve received your trainer application
          {id ? (
            <>
              {" "}
              (<span className="font-mono text-xs text-black">{id}</span>)
            </>
          ) : null}
          .
        </p>
        <p className="text-sm text-gray-600">
          Please click the verification link sent to{" "}
          <span className="font-semibold text-black">{email || "your email address"}</span> within 48 hours so
          our team can review your profile.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-block rounded-xl bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function BecomeTrainerSuccessPage(props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">
          Loading...
        </div>
      }
    >
      <SuccessContent {...props} />
    </Suspense>
  );
}
