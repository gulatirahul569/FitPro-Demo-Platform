export const DEFAULT_CHECKLIST = [
  { label: "Core Circuit", mins: "45 Mins", done: true },
  { label: "Cardio Burn", mins: "30 Mins", done: false },
  { label: "Evening Stretch", mins: "15 Mins", done: false },
];

export const DEFAULT_FITNESS_STATE = {
  heightCm: 170,
  weightKg: 70,
  activeCalories: 3250,
  weeklyGoalCalories: 4000,
  workoutMinutes: 340,
  stepsCurrent: 11000,
  stepsGoal: 16000,
  scheduledReminder: true,
  checklist: DEFAULT_CHECKLIST,
  chatMessages: [
    {
      from: "coach",
      text: "Hi! Ready for your home fitness session? Tap a quick reply or chat on WhatsApp.",
    },
  ],
};
