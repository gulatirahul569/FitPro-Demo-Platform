"use client";

import { useEffect, useState } from "react";
import { GLASS_PALETTE as p } from "./theme";

export const GUIDE_KEY = "kpwellora_guide_seen";

// [data-guide value to highlight, title, text]
const STEPS = [
  ["h-bell", "Notifications", "Tap the bell to see your updates."],
  ["h-goal", "Weekly Goal", "Your estimated calories and BMI. Tap to open BMI."],
  ["h-stats", "BMI and workout time", "Your BMI score and this week’s workout time."],
  ["h-trainers", "Trainers", "Browse trainers, open a profile or book a demo."],
  ["h-exercise", "Today Exercise", "Tap to watch today’s workout."],
  ["h-scheduled", "Scheduled", "Your next session and its reminder switch."],
  ["account", "Your account", "Your name or the Login and sign-up options start here. Use the email you booked with."],
  ["plan", "Active Plan", "Your package and booking status. The trainer and time show here once confirmed."],
  ["support", "Coach and WhatsApp Support", "Tap Chat when you need help."],
  ["links", "More options", "Other pages and settings are listed here."],
  ["home", "Home", "Brings you back to this screen."],
  ["workouts", "Workouts", "Opens the workout videos."],
  ["book", "Book Demo", "Choose a package, fill in your details, pick your times and pay."],
  ["schedule", "Schedule", "Your plan and sessions."],
  ["profile", "Profile", "Your profile and account."],
];

export default function MobileGuide() {
  const [step, setStep] = useState(-1);
  const [steps, setSteps] = useState(STEPS);

  // Only explain what is on the screen the guide was opened from.
  const start = () => {
    setSteps(STEPS.filter(([id]) => document.querySelector(`[data-guide="${id}"]`)));
    setStep(0);
  };

  useEffect(() => {
    try {
      if (!localStorage.getItem(GUIDE_KEY)) start();
    } catch {}
  }, []);

  const [box, setBox] = useState(null);

  // The help icon at the top of the screen restarts the guide.
  useEffect(() => {
    window.addEventListener("kpwellora:open-guide", start);
    return () => window.removeEventListener("kpwellora:open-guide", start);
  }, []);

  useEffect(() => {
    if (step < 0) return;
    const el = document.querySelector(`[data-guide="${steps[step][0]}"]`);
    el?.scrollIntoView({ block: "center" });
    const measure = () => setBox(el ? el.getBoundingClientRect() : null);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step, steps]);

  if (step < 0) return null;

  const [, title, text] = steps[step];
  // Keep the explanation on the opposite half from the highlighted item.
  const cardOnTop = box && box.top + box.height / 2 > window.innerHeight / 2;
  const last = step === steps.length - 1;

  const close = () => {
    try {
      localStorage.setItem(GUIDE_KEY, "1");
    } catch {}
    setStep(-1);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="App guide" className={`fixed inset-0 z-50 flex p-4 md:hidden ${cardOnTop ? "items-start" : "items-end"} ${box ? "" : "bg-black/70"}`}>
      {box && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-2xl border-2 border-white"
          style={{
            top: box.top - 4,
            left: box.left - 4,
            width: box.width + 8,
            height: box.height + 8,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.72)",
          }}
        />
      )}
      <div
        className="relative w-full rounded-3xl border p-5"
        style={{ background: "#151517", borderColor: p.border, color: p.text, marginTop: "env(safe-area-inset-top, 0px)", marginBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <p className="text-xs" style={{ color: p.muted }}>
          Step {step + 1} of {steps.length}
        </p>
        <h2 className="mt-1 text-lg font-bold">{title}</h2>
        <p className="mt-2 text-sm" style={{ color: p.muted }}>{text}</p>
        <div className="mt-5 flex items-center justify-between">
          <button type="button" onClick={close} className="py-2 text-sm font-semibold" style={{ color: p.muted }}>
            Skip
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="rounded-full border px-4 py-2 text-sm font-semibold" style={{ borderColor: p.border }}>
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (last ? close() : setStep(step + 1))}
              className="rounded-full px-5 py-2 text-sm font-bold"
              style={{ background: p.accent, color: p.accentText }}
            >
              {last ? "Start" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
