"use client";

import { useState } from "react";

export default function VerifyEmail({ email, token }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/user/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(token ? { token } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMessage(data.error || "Something went wrong.");
      else if (token) window.location.assign("/user/package");
      else setMessage("Link sent. Please check your inbox.");
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
      <h1 className="text-xl font-bold text-black">Confirm your email</h1>
      <p className="mt-2 text-sm text-gray-600">
        To protect your details, please confirm that {email} belongs to you.
      </p>
      <button
        type="button"
        onClick={submit}
        disabled={busy}
        className="mt-5 rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {token ? "Confirm my email" : "Email me a link"}
      </button>
      {message && <p className="mt-3 text-sm text-gray-700">{message}</p>}
    </div>
  );
}
