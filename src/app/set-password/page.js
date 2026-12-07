"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, KeyRound, Loader2, AlertTriangle } from "lucide-react";

function SetPasswordInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [checking, setChecking] = useState(true);
  const [tokenInfo, setTokenInfo] = useState(null);
  const [tokenError, setTokenError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    async function check() {
      if (!token) {
        if (active) {
          setTokenError("No invitation token was found in this link.");
          setChecking(false);
        }
        return;
      }
      try {
        const res = await fetch(`/api/auth/set-password?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data.valid) {
          setTokenError(data.error || "This link is invalid or has expired.");
        } else {
          setTokenInfo(data);
        }
      } catch {
        if (active) setTokenError("Could not validate your invitation link.");
      } finally {
        if (active) setChecking(false);
      }
    }
    check();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitError("");

    if (password.length < 8) {
      setSubmitError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Failed to set password.");
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch {
      setSubmitError("Network error while saving your password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-white px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#86bb27] text-white">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-black">Set your trainer password</h1>
            <p className="text-xs text-gray-500">KP WELLORA Trainer Onboarding</p>
          </div>
        </div>

        {checking ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-gray-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking invitation link...
          </div>
        ) : tokenError ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Link unavailable</p>
                <p className="mt-1">{tokenError}</p>
              </div>
            </div>
            <Link
              href="/login"
              className="block w-full rounded-xl bg-[#86bb27] py-2.5 text-center text-sm font-semibold text-white hover:bg-[#75a522]"
            >
              Go to Sign In
            </Link>
          </div>
        ) : done ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Password set successfully</p>
                <p className="mt-1">
                  Sign in with {tokenInfo?.email} to complete your verification and onboarding.
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="block w-full rounded-xl bg-[#86bb27] py-2.5 text-center text-sm font-semibold text-white hover:bg-[#75a522]"
            >
              Sign in now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
              Setting password for <span className="font-semibold text-black">{tokenInfo?.name}</span> (
              {tokenInfo?.email})
            </div>

            {submitError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {submitError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#86bb27] py-2.5 text-sm font-semibold text-white hover:bg-[#75a522] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Saving..." : "Activate Trainer Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function SetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">
          Loading...
        </div>
      }
    >
      <SetPasswordInner />
    </Suspense>
  );
}
