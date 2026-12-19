import { getDb } from "@/lib/db";
import {
  DEFAULT_CHECKLIST,
  DEFAULT_FITNESS_STATE,
} from "@/lib/mobileDefaults";

export { DEFAULT_CHECKLIST, DEFAULT_FITNESS_STATE };

function sanitizeChecklist(list) {
  if (!Array.isArray(list) || list.length === 0) return DEFAULT_CHECKLIST;
  return list.slice(0, 12).map((item) => ({
    label: String(item?.label || "Workout").trim().slice(0, 60),
    mins: String(item?.mins || "20 Mins").trim().slice(0, 20),
    done: Boolean(item?.done),
  }));
}

function sanitizeChat(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return DEFAULT_FITNESS_STATE.chatMessages;
  }
  return messages.slice(-30).map((m) => ({
    from: m?.from === "user" ? "user" : "coach",
    text: String(m?.text || "").trim().slice(0, 400),
  })).filter((m) => m.text);
}

const clampNum = (val, min, max, fallback) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};

export async function getMobileFitnessState(userId) {
  if (!userId) return { ...DEFAULT_FITNESS_STATE };
  const db = await getDb();
  const doc = await db.collection("mobileFitness").findOne({ userId: String(userId) });
  if (!doc) return { ...DEFAULT_FITNESS_STATE };

  return {
    heightCm: clampNum(doc.heightCm, 120, 230, DEFAULT_FITNESS_STATE.heightCm),
    weightKg: clampNum(doc.weightKg, 30, 200, DEFAULT_FITNESS_STATE.weightKg),
    activeCalories: clampNum(doc.activeCalories, 0, 50000, DEFAULT_FITNESS_STATE.activeCalories),
    weeklyGoalCalories: clampNum(doc.weeklyGoalCalories, 500, 20000, DEFAULT_FITNESS_STATE.weeklyGoalCalories),
    workoutMinutes: clampNum(doc.workoutMinutes, 0, 10000, DEFAULT_FITNESS_STATE.workoutMinutes),
    stepsCurrent: clampNum(doc.stepsCurrent, 0, 100000, DEFAULT_FITNESS_STATE.stepsCurrent),
    stepsGoal: clampNum(doc.stepsGoal, 1000, 100000, DEFAULT_FITNESS_STATE.stepsGoal),
    scheduledReminder:
      typeof doc.scheduledReminder === "boolean"
        ? doc.scheduledReminder
        : DEFAULT_FITNESS_STATE.scheduledReminder,
    checklist: sanitizeChecklist(doc.checklist),
    chatMessages: sanitizeChat(doc.chatMessages),
  };
}

export async function saveMobileFitnessState(userId, patch = {}) {
  const db = await getDb();
  const current = await getMobileFitnessState(userId);

  const next = {
    heightCm: patch.heightCm !== undefined ? clampNum(patch.heightCm, 120, 230, current.heightCm) : current.heightCm,
    weightKg: patch.weightKg !== undefined ? clampNum(patch.weightKg, 30, 200, current.weightKg) : current.weightKg,
    activeCalories:
      patch.activeCalories !== undefined
        ? clampNum(patch.activeCalories, 0, 50000, current.activeCalories)
        : current.activeCalories,
    weeklyGoalCalories:
      patch.weeklyGoalCalories !== undefined
        ? clampNum(patch.weeklyGoalCalories, 500, 20000, current.weeklyGoalCalories)
        : current.weeklyGoalCalories,
    workoutMinutes:
      patch.workoutMinutes !== undefined
        ? clampNum(patch.workoutMinutes, 0, 10000, current.workoutMinutes)
        : current.workoutMinutes,
    stepsCurrent:
      patch.stepsCurrent !== undefined
        ? clampNum(patch.stepsCurrent, 0, 100000, current.stepsCurrent)
        : current.stepsCurrent,
    stepsGoal:
      patch.stepsGoal !== undefined
        ? clampNum(patch.stepsGoal, 1000, 100000, current.stepsGoal)
        : current.stepsGoal,
    scheduledReminder:
      typeof patch.scheduledReminder === "boolean"
        ? patch.scheduledReminder
        : current.scheduledReminder,
    checklist: patch.checklist !== undefined ? sanitizeChecklist(patch.checklist) : current.checklist,
    chatMessages: patch.chatMessages !== undefined ? sanitizeChat(patch.chatMessages) : current.chatMessages,
  };

  await db.collection("mobileFitness").updateOne(
    { userId: String(userId) },
    {
      $set: {
        ...next,
        userId: String(userId),
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  return next;
}

export async function getUserMobileOverview(user) {
  if (!user?.id) {
    return {
      fitness: { ...DEFAULT_FITNESS_STATE },
      bookings: [],
      enrollment: null,
      latestLead: null,
    };
  }

  const db = await getDb();
  const email = String(user.email || "").trim().toLowerCase();

  const [fitness, userLeads, demoBookings, enrollments] = await Promise.all([
    getMobileFitnessState(user.id),
    email
      ? db
          .collection("leads")
          .find({ email })
          .sort({ createdAt: -1 })
          .limit(5)
          .toArray()
      : Promise.resolve([]),
    email
      ? db
          .collection("demoBookings")
          .find({
            customerEmail: email,
            status: { $in: ["Confirmed", "Waiting for Customer", "Waiting for Trainer", "Rescheduled", "Pending Payment"] },
          })
          .sort({ date: 1, time: 1 })
          .limit(10)
          .toArray()
      : Promise.resolve([]),
    db
      .collection("enrollments")
      .find(email ? { $or: [{ userId: String(user.id) }, { customerEmail: email }] } : { userId: String(user.id) })
      .sort({ createdAt: -1 })
      .limit(3)
      .toArray(),
  ]);

  const bookings = demoBookings.map((b) => ({
    id: b._id.toString(),
    bookingId: b.bookingId || "",
    trainerName: b.trainerName || "Assigned Coach",
    trainerId: b.trainerId || "",
    date: b.date || "",
    time: b.time || "",
    status: b.status || "Waiting for Customer",
    kind: b.kind || "demo",
    packageName: b.packageName || "",
  }));

  const activeEnrollment = enrollments[0]
    ? {
        id: enrollments[0]._id.toString(),
        packageName: enrollments[0].packageName || enrollments[0].packageSlug || "Training Plan",
        status: enrollments[0].status || "Trial",
        trainerName: enrollments[0].trainerName || "",
        trainerId: enrollments[0].trainerId || "",
        sessionsTotal: enrollments[0].sessionsTotal || 0,
        sessionsUsed: enrollments[0].sessionsUsed || 0,
      }
    : null;

  const latestLead = userLeads[0]
    ? {
        id: userLeads[0]._id.toString(),
        leadId: userLeads[0].leadId || "",
        packageName: userLeads[0].packageName || "",
        status: userLeads[0].status || "",
        paymentStatus: userLeads[0].paymentStatus || "",
      }
    : null;

  return {
    fitness,
    bookings,
    enrollment: activeEnrollment,
    latestLead,
  };
}
