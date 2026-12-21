"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { FEATURES } from "@/lib/features";
import { CheckCircle2, Lock, Loader2, Phone } from "lucide-react";
import CustomerOnboardingForm from "@/components/onboarding/CustomerOnboardingForm";

export default function PublicOnboardingPage() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });
  const [phone, setPhone] = useState("");
  const [checking, setChecking] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/onboarding/${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => ({}));
        setState({ loading: false, ok: res.ok, status: res.status, ...data });
      } catch {
        setState({ loading: false, ok: false, error: "Could not load onboarding link." });
      }
    }
    load();
  }, [token]);

  async function verifyPhone(e) {
    e.preventDefault();
    if (checking) return;
    setChecking(true);
    setPhoneError("");
    try {
      const res = await fetch(`/api/onboarding/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify-phone", phone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.locked) {
          setState((prev) => ({ ...prev, locked: true, valid: false }));
        }
        setPhoneError(data.error || "Phone check failed.");
        return;
      }
      setState((prev) => ({
        ...prev,
        phoneVerified: true,
        prefill: data.prefill,
      }));
    } catch {
      setPhoneError("Network error. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  if (state.loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <Loader2 className="h-8 w-8 animate-spin text-black" />
      </main>
    );
  }

  if (completed || state.alreadyComplete) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
          <h1 className="mt-4 text-2xl font-bold text-black">Onboarding complete</h1>
          <p className="mt-2 text-sm text-gray-600">
            Thank you! Our team has received your onboarding details and will coordinate your sessions shortly.
          </p>
          {FEATURES.customerPackagePage && (
            <>
              <p className="mt-4 text-sm text-gray-600">
                Sign in with Google using the email you entered here to see your bookings and package.
              </p>
              <button
                type="button"
                onClick={() => signIn("google", { callbackUrl: "/user/package" })}
                className="mt-4 w-full rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-black hover:border-black"
              >
                Sign in with Google
              </button>
            </>
          )}
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to KP WELLORA
          </Link>
        </div>
      </main>
    );
  }

  if (!state.valid || state.locked || state.expired) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-gray-400" />
          <h1 className="mt-4 text-xl font-bold text-black">
            {state.locked
              ? "Onboarding link locked"
              : state.expired
                ? "Onboarding link expired"
                : "Link unavailable"}
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {state.error || "Please contact the KP WELLORA sales team for a fresh onboarding link."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 sm:p-8">
        <div className="mb-6 border-b border-gray-100 pb-4">
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
            KP WELLORA Customer Onboarding
          </p>
          <h1 className="mt-1 text-2xl font-bold text-black">
            {state.packageName || "Complete your onboarding"}
          </h1>
        </div>

        {!state.phoneVerified ? (
          <form onSubmit={verifyPhone} className="space-y-4">
            <p className="text-sm text-gray-600">
              For your security, please re-enter the mobile number you used when booking to unlock the onboarding form.
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                Mobile number *
              </label>
              <div className="relative">
                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-4 text-sm text-black focus:border-black focus:outline-none"
                />
              </div>
            </div>
            {phoneError && (
              <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {phoneError}
              </p>
            )}
            <button
              type="submit"
              disabled={checking}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {checking && <Loader2 size={16} className="animate-spin" />}
              {checking ? "Checking..." : "Verify & Continue"}
            </button>
          </form>
        ) : (
          <CustomerOnboardingForm
            endpoint={`/api/onboarding/${encodeURIComponent(token)}`}
            prefill={state.prefill || {}}
            onSuccess={() => setCompleted(true)}
          />
        )}
      </div>
    </main>
  );
}
