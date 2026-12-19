"use client";

import { GLASS_CARD_STYLE, GLASS_PALETTE, getBmiMetrics } from "./theme";
import { formatPrice } from "@/lib/packages";

export default function BmiScreen({
  heightCm = 170,
  weightKg = 70,
  lowestDemoPrice = 399,
  onChangeBodyMetrics,
  onOpenBook,
}) {
  const p = GLASS_PALETTE;
  const bmi = getBmiMetrics(heightCm, weightKg);

  return (
    <div className="space-y-4 px-4 pb-4 mobile-anim-in">
      <div className="pt-2">
        <h1 className="text-xl font-extrabold">BMI &amp; Health</h1>
        <p className="text-xs" style={{ color: p.muted }}>
          Live body mass snapshot for your trainer
        </p>
      </div>

      {/* BMI Result Glass Card */}
      <div
        className="glass-card space-y-3 rounded-[24px] p-5 text-center"
        style={GLASS_CARD_STYLE}
      >
        <div className="text-4xl font-black tabular-nums">{bmi.val}</div>
        <span
          className="inline-block rounded-full px-3.5 py-1 text-xs font-extrabold"
          style={{ background: p.accent, color: p.accentText }}
        >
          {bmi.tag}
        </span>

        <div className="pt-2">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="w-1/4 bg-sky-400" />
            <div className="w-1/4 bg-emerald-400" />
            <div className="w-1/4 bg-amber-400" />
            <div className="w-1/4 bg-rose-500" />
          </div>
          <div
            className="mt-1.5 flex justify-between text-xs"
            style={{ color: p.muted }}
          >
            <span>&lt;18.5</span>
            <span>18.5–24.9</span>
            <span>25–29.9</span>
            <span>30+</span>
          </div>
        </div>
      </div>

      {/* Sliders Card */}
      <div
        className="glass-card space-y-4 rounded-[24px] p-4"
        style={GLASS_CARD_STYLE}
      >
        <div>
          <div className="mb-1.5 flex justify-between text-xs">
            <span style={{ color: p.muted }}>Height</span>
            <span className="font-bold tabular-nums">{heightCm} cm</span>
          </div>
          <input
            type="range"
            min="135"
            max="210"
            value={heightCm}
            onChange={(e) =>
              onChangeBodyMetrics({ heightCm: Number(e.target.value) })
            }
            className="w-full"
            style={{ accentColor: p.accent }}
          />
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs">
            <span style={{ color: p.muted }}>Weight</span>
            <span className="font-bold tabular-nums">{weightKg} kg</span>
          </div>
          <input
            type="range"
            min="35"
            max="140"
            value={weightKg}
            onChange={(e) =>
              onChangeBodyMetrics({ weightKg: Number(e.target.value) })
            }
            className="w-full"
            style={{ accentColor: p.accent }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenBook}
        className="w-full rounded-full py-3.5 text-xs font-extrabold transition hover:opacity-95"
        style={{ background: p.accent, color: p.accentText }}
      >
        Get Personalized Plan ({formatPrice(lowestDemoPrice)} Demo)
      </button>
    </div>
  );
}
