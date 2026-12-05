"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [state, setState] = useState({
    loading: true,
    ok: false,
    error: "",
    data: null,
  });

  useEffect(() => {
    let active = true;
    async function run() {
      if (!token) {
        if (active) {
          setState({ loading: false, ok: false, error: "Verification token is missing.", data: null });
        }
        return;
      }

      try {
        const res = await fetch(`/api/trainer-application/verify?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data.ok) {
          setState({ loading: false, ok: false, error: data.error || "Verification failed.", data: null });
        } else {
          setState({ loading: false, ok: true, error: "", data });
        }
      } catch {
        if (active) {
          setState({ loading: false, ok: false, error: "Could not verify email right now.", data: null });
        }
      }
    }
    run();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-center">
        {state.loading ? (
          <div className="flex flex-col items-center gap-3 py-8 text-sm text-gray-600">
            <Loader2 className="h-6 w-6 animate-spin text-black" />
            Verifying your email address...
          </div>
        ) : state.ok ? (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-black">Email verified</h1>
            <p className="text-sm text-gray-600">
              Thank you, <span className="font-semibold text-black">{state.data?.name}</span>. Your application (
              <span className="font-mono text-xs">{state.data?.applicationId}</span>) is now in review with our
              recruitment team. We will notify you by email about shortlisting and interview scheduling.
            </p>
            <Link
              href="/"
              className="inline-block rounded-xl bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
            >
              Back to KP WELLORA
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-black">Verification link issue</h1>
            <p className="text-sm text-red-700">{state.error}</p>
            <Link
              href="/become-trainer"
              className="inline-block rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-black hover:bg-gray-100"
            >
              Return to Application Page
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifyTrainerEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">
          Loading...
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
