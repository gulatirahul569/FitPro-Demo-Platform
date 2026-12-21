export const todayIST = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export function addDays(key, n) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// The Monday of the week, used to reset steps every week
export const weekKey = (key = todayIST()) =>
  addDays(key, -((new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7));

export const weekSteps = (f) => (f.stepsWeek === weekKey() ? Number(f.stepsCurrent) || 0 : 0);

// The checklist for one day, with "done" worked out for that day
export const itemsFor = (list = [], date = todayIST()) =>
  list
    .map((item, index) => ({ ...item, index, done: Boolean(item.doneDates?.includes(date)) }))
    .filter((item) => item.repeat !== false || item.date === date);

// Days in a row with at least one tick (today may still be pending)
export function streak(list = []) {
  const done = new Set(list.flatMap((i) => i.doneDates || []));
  let day = todayIST();
  if (!done.has(day)) day = addDays(day, -1);
  let count = 0;
  while (done.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

// This week's workout time and estimated calories.
// Calories = MET x 3.5 x body weight (kg) / 200 x minutes, with MET 5 for moderate exercise.
// The weekly target is 150 minutes, or 200 if BMI is 25 or more.
export function weekStats(f) {
  const start = weekKey();
  const weight = Number(f.weightKg) || 70;
  const height = (Number(f.heightCm) || 170) / 100;
  const perMinute = (5 * 3.5 * weight) / 200;

  const timer = f.workoutWeek === start ? Number(f.workoutMinutes) || 0 : 0;
  const ticked = (f.checklist || []).reduce(
    (sum, i) => sum + (parseInt(i.mins, 10) || 0) * (i.doneDates || []).filter((d) => d >= start).length,
    0
  );
  const workoutMinutes = timer + ticked;
  const goalMinutes = weight / (height * height) >= 25 ? 200 : 150;

  return {
    workoutMinutes,
    activeCalories: Math.round(workoutMinutes * perMinute),
    weeklyGoalCalories: Math.round(goalMinutes * perMinute),
  };
}
