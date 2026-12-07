"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Calculator,
  CheckCircle2,
  HeartPulse,
  RefreshCcw,
  Ruler,
  Scale,
  Sparkles,
} from "lucide-react";

function getBmiInfo(value) {
  if (value < 18.5) {
    return {
      category: "Underweight",
      tone: "blue",
      description: "Your BMI is below the commonly used healthy range. Balanced nutrition and an appropriate fitness plan can help support your goals.",
    };
  }
  if (value < 25) {
    return {
      category: "Healthy weight",
      tone: "green",
      description: "Your BMI is within the commonly used healthy range. Keep building consistent habits that support your wellbeing.",
    };
  }
  if (value < 30) {
    return {
      category: "Overweight",
      tone: "amber",
      description: "Your BMI is above the commonly used healthy range. Regular activity and sustainable nutrition habits may help.",
    };
  }
  return {
    category: "Obesity range",
    tone: "red",
    description: "Your BMI is in the obesity range. Consider discussing a safe, structured wellness plan with a qualified professional.",
  };
}

function BmiGauge({ bmi }) {
  const clamped = Math.min(Math.max(bmi, 15), 40);
  const angle = ((clamped - 15) / 25) * 180 - 90;

  return (
    <div className="relative mx-auto h-36 w-full max-w-[290px]">
      <svg viewBox="0 0 260 145" className="h-full w-full" role="img" aria-label={`BMI gauge showing ${bmi.toFixed(1)}`}>
        <defs>
          <linearGradient id="wellora-bmi-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22a7ed" />
            <stop offset="38%" stopColor="#20c878" />
            <stop offset="68%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        <path d="M 28 126 A 102 102 0 0 1 232 126" fill="none" stroke="#26323a" strokeWidth="17" strokeLinecap="round" />
        <path d="M 28 126 A 102 102 0 0 1 232 126" fill="none" stroke="url(#wellora-bmi-gradient)" strokeWidth="17" strokeLinecap="round" />
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "130px 126px", transition: "transform 180ms ease-out" }}>
          <path d="M130 126 L130 35" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
          <circle cx="130" cy="126" r="7" fill="#a3e635" stroke="#0b1115" strokeWidth="3" />
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Your BMI</div>
        <div className="text-4xl font-black tracking-tight text-white">{bmi.toFixed(1)}</div>
      </div>
    </div>
  );
}

function NumberField({ label, value, onChange, placeholder, min, max, step = "1", suffix, icon: Icon }) {
  return (
    <div className="block min-w-0">
      <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
        {Icon && <Icon size={16} className="text-lime-400" />}
        {label}
      </span>
      <span className="flex items-center rounded-2xl border border-white/10 bg-[#111a20] px-4 transition focus-within:border-lime-400/70 focus-within:ring-2 focus-within:ring-lime-400/10">
        <input
          type="number"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          min={min}
          max={max}
          step={step}
          className="w-full min-w-0 bg-transparent py-3.5 text-base font-semibold text-white outline-none placeholder:text-slate-500"
        />
        {suffix && <span className="pl-2 text-sm text-slate-400">{suffix}</span>}
      </span>
    </div>
  );
}

export default function BmiCalculatorClient() {
  const [unit, setUnit] = useState("metric");
  const [weight, setWeight] = useState("70");
  const [heightCm, setHeightCm] = useState("170");
  const [feet, setFeet] = useState("5");
  const [inches, setInches] = useState("7");

  // BMI is derived directly from the current inputs, so the result updates
  // immediately while the user moves either slider or edits a number field.
  const calculation = useMemo(() => {
    const enteredWeight = Number(weight);
    if (!weight || !Number.isFinite(enteredWeight) || enteredWeight <= 0) return null;

    let weightKg;
    let heightM;

    if (unit === "metric") {
      const cm = Number(heightCm);
      if (!heightCm || !Number.isFinite(cm) || cm < 80 || cm > 250) return null;
      weightKg = enteredWeight;
      heightM = cm / 100;
    } else {
      const ft = Number(feet);
      const inch = Number(inches || 0);
      if (!feet || !Number.isFinite(ft) || ft < 3 || ft > 8 || !Number.isFinite(inch) || inch < 0 || inch > 11) return null;
      weightKg = enteredWeight * 0.45359237;
      heightM = (ft * 12 + inch) * 0.0254;
    }

    if (!heightM || !Number.isFinite(heightM)) return null;
    const bmi = weightKg / (heightM * heightM);
    if (!Number.isFinite(bmi) || bmi < 10 || bmi > 100) return null;

    return { bmi, ...getBmiInfo(bmi) };
  }, [unit, weight, heightCm, feet, inches]);

  const reset = () => {
    setWeight(unit === "metric" ? "70" : "154");
    setHeightCm("170");
    setFeet("5");
    setInches("7");
  };

  const toneClasses = {
    blue: "border-sky-400/25 bg-sky-400/10 text-sky-300",
    green: "border-lime-400/25 bg-lime-400/10 text-lime-300",
    amber: "border-amber-400/25 bg-amber-400/10 text-amber-300",
    red: "border-rose-400/25 bg-rose-400/10 text-rose-300",
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#080e12] pb-16 pt-28 text-white">
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
        <div className="absolute -right-40 top-20 h-96 w-96 rounded-full bg-lime-400/10 blur-[120px]" />
        <div className="absolute -left-40 top-[38rem] h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute inset-0 opacity-[0.035]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="mb-10 grid items-end gap-6 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-lime-400/20 bg-lime-400/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-lime-300">
              <HeartPulse size={15} /> Free fitness tool
            </div>
            <h1 className="max-w-3xl text-4xl font-black leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl">
              Know your numbers.
              <span className="block text-lime-400">Own your progress.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400 sm:text-lg">
              Adjust your height and weight to see your BMI update instantly. Take the next step in your fitness journey with KP WELLORA.
            </p>
          </div>
          <div className="hidden items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 lg:flex">
            <div className="rounded-xl bg-lime-400/10 p-3 text-lime-400"><Sparkles size={22} /></div>
            <div>
              <div className="text-sm font-bold text-white">Small steps. Stronger you.</div>
              <div className="text-xs text-slate-400">Live results as you adjust</div>
            </div>
          </div>
        </header>

        <div className="grid items-stretch gap-6 lg:grid-cols-[1.08fr_.92fr]">
          <section className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#182229] to-[#10171c] p-5 shadow-2xl shadow-black/20 sm:p-8">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-lime-400/10 p-3 text-lime-400"><Scale size={23} /></div>
                <div>
                  <h2 className="text-xl font-bold">Your measurements</h2>
                  <p className="text-sm text-slate-400">Move the sliders to update your BMI live</p>
                </div>
              </div>
              <div className="inline-flex rounded-full border border-white/10 bg-black/20 p-1">
                <button type="button" onClick={() => { setUnit("metric"); setWeight("70"); setHeightCm("170"); }} className={`rounded-full px-4 py-2.5 text-xs font-bold transition sm:text-sm ${unit === "metric" ? "bg-lime-400 text-slate-950 shadow-lg shadow-lime-400/20" : "text-slate-400 hover:text-white"}`}>Metric</button>
                <button type="button" onClick={() => { setUnit("imperial"); setWeight("154"); setFeet("5"); setInches("7"); }} className={`rounded-full px-4 py-2.5 text-xs font-bold transition sm:text-sm ${unit === "imperial" ? "bg-lime-400 text-slate-950 shadow-lg shadow-lime-400/20" : "text-slate-400 hover:text-white"}`}>Imperial</button>
              </div>
            </div>

            <div className="space-y-8">
              <div>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <NumberField label="Weight" icon={Scale} value={weight} onChange={setWeight} placeholder={unit === "metric" ? "70" : "154"} min={unit === "metric" ? "1" : "2"} max={unit === "metric" ? "300" : "660"} step="0.1" suffix={unit === "metric" ? "kg" : "lb"} />
                </div>
                <input aria-label="Adjust weight" type="range" min={unit === "metric" ? "30" : "66"} max={unit === "metric" ? "180" : "400"} step={unit === "metric" ? "0.1" : "1"} value={weight || (unit === "metric" ? "70" : "154")} onChange={(e) => setWeight(e.target.value)} className="h-2 w-full cursor-pointer accent-lime-400" />
                <div className="mt-2 flex justify-between text-xs text-slate-500"><span>{unit === "metric" ? "30 kg" : "66 lb"}</span><span>{unit === "metric" ? "180 kg" : "400 lb"}</span></div>
              </div>

              {unit === "metric" ? (
                <div>
                  <NumberField label="Height" icon={Ruler} value={heightCm} onChange={setHeightCm} placeholder="170" min="80" max="250" step="0.5" suffix="cm" />
                  <input aria-label="Adjust height" type="range" min="100" max="220" step="0.5" value={heightCm || "170"} onChange={(e) => setHeightCm(e.target.value)} className="mt-4 h-2 w-full cursor-pointer accent-lime-400" />
                  <div className="mt-2 flex justify-between text-xs text-slate-500"><span>100 cm</span><span>220 cm</span></div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <NumberField label="Height — feet" icon={Ruler} value={feet} onChange={setFeet} placeholder="5" min="3" max="8" />
                    <input aria-label="Adjust height in feet" type="range" min="3" max="8" step="1" value={feet || "5"} onChange={(e) => setFeet(e.target.value)} className="mt-4 h-2 w-full cursor-pointer accent-lime-400" />
                  </div>
                  <div>
                    <NumberField label="Height — inches" value={inches} onChange={setInches} placeholder="7" min="0" max="11" />
                    <input aria-label="Adjust height in inches" type="range" min="0" max="11" step="1" value={inches || "7"} onChange={(e) => setInches(e.target.value)} className="mt-4 h-2 w-full cursor-pointer accent-lime-400" />
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row">
                <div className="flex flex-1 items-center gap-3 rounded-2xl border border-lime-400/15 bg-lime-400/[0.06] px-4 py-3">
                  <CheckCircle2 size={19} className="shrink-0 text-lime-400" />
                  <p className="text-sm text-slate-300">Your result changes automatically as you adjust your measurements.</p>
                </div>
                <button type="button" onClick={reset} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 px-5 py-3 font-semibold text-slate-300 transition hover:border-white/25 hover:bg-white/5">
                  <RefreshCcw size={18} /> Reset
                </button>
              </div>
            </div>
          </section>

          <section aria-live="polite" className="relative overflow-hidden rounded-[2rem] border border-lime-400/20 bg-gradient-to-br from-[#1a2924] via-[#111b1b] to-[#10171c] p-5 shadow-2xl shadow-black/20 sm:p-8">
            <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-lime-400/10 blur-3xl" />
            <div className="relative">
              <div className="mb-7 flex items-center gap-3">
                <div className="rounded-2xl bg-lime-400/10 p-3 text-lime-400"><Activity size={23} /></div>
                <div>
                  <h2 className="text-xl font-bold">Live BMI result</h2>
                  <p className="text-sm text-slate-400">Updates as you move the sliders</p>
                </div>
                <span className="ml-auto rounded-full border border-lime-400/20 bg-lime-400/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-lime-300">Live</span>
              </div>

              {calculation ? (
                <div>
                  <BmiGauge bmi={calculation.bmi} />
                  <div className={`mx-auto mt-2 w-fit rounded-full border px-4 py-2 text-sm font-bold ${toneClasses[calculation.tone]}`}>{calculation.category}</div>
                  <p className="mx-auto mt-4 max-w-sm text-center text-sm leading-6 text-slate-300">{calculation.description}</p>

                  <div className="mt-7 rounded-2xl border border-white/10 bg-black/20 p-5">
                    <div className="mb-4 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                      <span>BMI category scale</span>
                      <span className="text-white">{calculation.bmi.toFixed(1)}</span>
                    </div>
                    <div className="flex h-3 overflow-hidden rounded-full">
                      <div className="w-[18.5%] bg-sky-400" />
                      <div className="w-[25%] bg-lime-400" />
                      <div className="w-[20%] bg-amber-400" />
                      <div className="flex-1 bg-rose-500" />
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-1 text-center text-[9px] font-semibold text-slate-500 sm:text-[10px]">
                      <span>Below 18.5</span><span>18.5–24.9</span><span>25–29.9</span><span>30+</span>
                    </div>
                  </div>

                  <Link href="/book-demo" className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-lime-400 py-4 font-extrabold text-slate-950 transition hover:bg-lime-300">
                    Get expert guidance <ArrowRight size={18} />
                  </Link>
                </div>
              ) : (
                <div className="flex min-h-[390px] flex-col items-center justify-center text-center">
                  <div className="mb-5 rounded-full border border-lime-400/20 bg-lime-400/[0.07] p-6 text-lime-400"><Calculator size={42} /></div>
                  <h3 className="text-2xl font-extrabold">Enter your measurements</h3>
                  <p className="mt-3 max-w-xs text-sm leading-6 text-slate-400">Enter a valid height and weight to see your BMI result here instantly.</p>
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="mt-7 grid gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:grid-cols-3 sm:p-6">
          {[
            { icon: HeartPulse, title: "Understand your health", copy: "Get a simple snapshot of your BMI." },
            { icon: Scale, title: "Track your measurements", copy: "Adjust your height and weight anytime." },
            { icon: Activity, title: "Keep moving forward", copy: "Build sustainable fitness habits." },
          ].map(({ icon: Icon, title, copy }) => (
            <div key={title} className="flex items-center gap-3 px-2 py-2">
              <div className="rounded-xl bg-lime-400/10 p-3 text-lime-400"><Icon size={21} /></div>
              <div><h3 className="text-sm font-bold text-white">{title}</h3><p className="mt-1 text-xs text-slate-400">{copy}</p></div>
            </div>
          ))}
        </section>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          BMI is a screening measure, not a diagnosis. It does not directly measure body fat or distinguish muscle from fat.
          <span className="block pt-1 font-semibold text-lime-400">A healthier you, a stronger tomorrow.</span>
        </p>
      </div>
    </main>
  );
}
  