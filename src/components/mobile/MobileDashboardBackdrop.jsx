"use client";

import { GLASS_PALETTE } from "./theme";

export default function MobileDashboardBackdrop() {
  const p = GLASS_PALETTE;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden md:hidden">
      <div
        className="absolute -top-12 -right-14 h-64 w-64 rounded-full opacity-35 blur-3xl"
        style={{ background: p.orb1 }}
      />
      <div
        className="absolute top-72 -left-16 h-60 w-60 rounded-full opacity-25 blur-3xl"
        style={{ background: p.orb2 }}
      />
    </div>
  );
}
