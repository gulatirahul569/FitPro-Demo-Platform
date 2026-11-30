"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { COUNTRIES, getCountry, normalizePhone } from "@/lib/phone";

export default function PhoneInput({
  id,
  country,
  value,
  onChange,
  onCountryChange,
  hasError = false,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const selected = getCountry(country);

  // Digits only, capped at the country's max length.
  // Pasted "+91 98765 43210" or "098765 43210" is cleaned first.
  const handleChange = (e) => {
    const digits = normalizePhone(e.target.value, country).slice(0, selected.max);
    onChange({ target: { value: digits, type: "tel" } });
  };

  // Close the list when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const borderClass = hasError ? "border-red-400" : "border-slate-300";

  return (
    <div ref={wrapRef} className="relative flex">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Country code, ${selected.name} +${selected.dial}`}
        onClick={() => setOpen((o) => !o)}
        className={`flex shrink-0 items-center gap-1 rounded-l-lg border border-r-0 bg-slate-50 px-3 text-base font-medium text-slate-800 outline-none transition hover:bg-slate-100 focus:ring-2 focus:ring-slate-900/10 lg:text-sm ${borderClass}`}
      >
        <span className="text-xs text-slate-500">{selected.iso}</span>
        <span>+{selected.dial}</span>
        <ChevronDown size={15} className="text-slate-500" />
      </button>

      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder={selected.example}
        aria-invalid={hasError}
        value={value}
        onChange={handleChange}
        className={`w-full min-w-0 rounded-lg rounded-l-none border bg-white px-4 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 lg:py-3 lg:text-sm ${
          hasError
            ? "border-red-400 focus:border-red-500 focus:ring-red-400/20"
            : "border-slate-300 focus:border-slate-900 focus:ring-slate-900/10"
        }`}
      />

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 top-full z-30 mt-1 max-h-60 w-72 max-w-[85vw] overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl"
        >
          {COUNTRIES.map((c) => (
            <li key={c.iso} role="option" aria-selected={c.iso === country}>
              <button
                type="button"
                onClick={() => {
                  onCountryChange(c.iso);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-100 ${
                  c.iso === country ? "bg-slate-50 font-medium" : ""
                }`}
              >
                <span className="text-slate-800">{c.name}</span>
                <span className="text-slate-500">+{c.dial}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}