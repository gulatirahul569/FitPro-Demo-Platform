export const GLASS_PALETTE = {
  name: "Titanium Grey Glass",
  bg: "#090A0C",
  glass: "rgba(255, 255, 255, 0.065)",
  glassStrong: "rgba(34, 36, 42, 0.72)",
  border: "rgba(255, 255, 255, 0.14)",
  accent: "#F4F4F5",
  accentSoft: "rgba(244, 244, 245, 0.16)",
  accentText: "#090A0C",
  text: "#FAFAFA",
  muted: "#A1A1AA",
  orb1: "#71717A",
  orb2: "#3F3F46",
};

export const MOBILE_IMAGES = {
  welcome: "/hero-30-50-branded.webp",
  coach: "/trainers-hero-branded.webp",
  workout: "/strengthdemo.webp",
  exercise: "/personaltrainerdemo.webp",
  yoga: "/yogademo.webp",
  cardio: "/weightlossdemo.webp",
};

export const DAY_TARGETS = [
  [
    { name: "Morning Mobility", dur: "30 Mins", detail: "3 sets • Full body" },
    { name: "Core Stability", dur: "25 Mins", detail: "4 sets • 15 reps" },
  ],
  [
    { name: "Home Cardio Burn", dur: "35 Mins", detail: "HIIT • No gear" },
    { name: "Yoga Recovery", dur: "20 Mins", detail: "Guided stretch" },
  ],
  [
    { name: "Home Demo Trial", dur: "45 Mins", detail: "1-on-1 Guided • Home" },
    { name: "Plank Dumbbell Row", dur: "30 Mins", detail: "3 sets • 12 reps" },
    { name: "Seated Knee Raise", dur: "20 Mins", detail: "3 sets • 15 reps" },
  ],
  [
    { name: "Lower Body Flow", dur: "40 Mins", detail: "4 sets • 12 reps" },
    { name: "Posture Reset", dur: "15 Mins", detail: "Breathwork" },
  ],
  [
    { name: "Upper Strength", dur: "45 Mins", detail: "Strength • Home" },
  ],
  [
    { name: "Weekend Yoga", dur: "50 Mins", detail: "Flexibility & Core" },
  ],
];

export function getBmiMetrics(heightCm, weightKg) {
  const m = Math.max(0.5, Number(heightCm || 170) / 100);
  const w = Math.max(20, Number(weightKg || 70));
  const val = +(w / (m * m)).toFixed(1);
  if (val < 18.5) return { val, tag: "Underweight" };
  if (val < 25) return { val, tag: "Healthy" };
  if (val < 30) return { val, tag: "Overweight" };
  return { val, tag: "Obese" };
}

export function formatMinutesAsHours(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export function getUpcomingDaysIST(count = 6) {
  const nowIST = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const list = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(nowIST.getTime() + i * 24 * 60 * 60 * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const weekday = d.toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }).toUpperCase();
    const monthShort = d.toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    });
    list.push({
      key: `${yyyy}-${mm}-${dd}`,
      dayNum: d.getUTCDate(),
      weekday,
      label: `${monthShort} ${d.getUTCDate()}`,
    });
  }
  return list;
}

export function getYouTubeId(url) {
  if (!url || typeof url !== "string") return null;
  const m = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{6,})/
  );
  return m ? m[1] : null;
}

export const GLASS_CARD_STYLE = {
  background: GLASS_PALETTE.glass,
  border: `1px solid ${GLASS_PALETTE.border}`,
};

export const MOBILE_CATEGORIES = [
  { id: "", label: "All" },
  { id: "muscle-building", label: "Muscle" },
  { id: "weight-loss", label: "Weight Loss" },
  { id: "yoga-mobility", label: "Yoga" },
  { id: "fitness-cardio", label: "Cardio" },
];

export function isPlaceholderTrainerName(name) {
  return (
    !name ||
    /^(test\s*\d*|trainer|main(\s*\d+)?)$/i.test(String(name).trim())
  );
}

export function doesVideoBelongToTrainer(trainer, video) {
  if (!trainer || !video) return false;
  if (
    video.trainerId &&
    trainer.id &&
    String(video.trainerId) === String(trainer.id)
  ) {
    return true;
  }
  const tName = String(trainer.name || "").trim().toLowerCase();
  const vName = String(video.trainer || video.trainerName || "")
    .trim()
    .toLowerCase();
  return Boolean(tName && vName && tName === vName);
}
