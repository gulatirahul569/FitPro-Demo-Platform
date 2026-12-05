const IST_TZ = "Asia/Kolkata";

/**
 * Points awarded for a completed booking:
 * - package-session: 2 points
 * - demo or intro: 1 point
 * - anything not Completed: 0 points
 */
export function getSessionPoints(booking) {
  if (!booking || booking.status !== "Completed") return 0;
  return booking.kind === "package-session" ? 2 : 1;
}

/**
 * Formats "Rahul Gulati" -> "Rahul G." (single-word names stay as-is).
 */
export function formatShortTrainerName(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "Trainer";
  if (parts.length === 1) return parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${parts[0]} ${lastInitial}.`;
}

/**
 * Extracts 1-2 uppercase initials for avatar circles.
 */
export function getTrainerInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "TR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

/**
 * Returns { startDate, endDate } in YYYY-MM-DD (Asia/Kolkata) for "week" or "month",
 * or null for "all". Week runs Monday -> Sunday in IST.
 */
export function getISTPeriodBounds(period = "week", now = new Date()) {
  if (period === "all") return null;

  const todayIST = new Date(now).toLocaleDateString("en-CA", { timeZone: IST_TZ });
  const [y, m, d] = todayIST.split("-").map(Number);

  if (period === "month") {
    const startDate = `${y}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const endDate = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return { startDate, endDate };
  }

  // "week": Monday (1) through Sunday (7)
  const anchor = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = anchor.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(anchor);
  monday.setUTCDate(anchor.getUTCDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  return {
    startDate: monday.toISOString().slice(0, 10),
    endDate: sunday.toISOString().slice(0, 10),
  };
}

function getBookingISTDate(booking) {
  if (typeof booking?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(booking.date)) {
    return booking.date;
  }
  const fallback = booking?.completedAt || booking?.updatedAt || booking?.createdAt;
  if (!fallback) return null;
  const parsed = new Date(fallback);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-CA", { timeZone: IST_TZ });
}

/**
 * Pure leaderboard builder: aggregates points & completed sessions per trainer,
 * sorts descending by points -> sessions -> name, and assigns 1-based ranks.
 */
export function buildLeaderboard(
  trainers = [],
  bookings = [],
  { period = "week", now = new Date() } = {}
) {
  const bounds = getISTPeriodBounds(period, now);
  const statsByTrainer = new Map();

  for (const t of trainers) {
    const id = String(t.userId || t._id || "");
    if (!id) continue;
    statsByTrainer.set(id, {
      trainerId: id,
      shortName: formatShortTrainerName(t.name),
      initials: getTrainerInitials(t.name),
      points: 0,
      completedSessions: 0,
      packageSessions: 0,
      demoIntroSessions: 0,
    });
  }

  for (const b of bookings) {
    const pts = getSessionPoints(b);
    if (pts === 0) continue;

    const trainerId = String(b.trainerId || "");
    const entry = statsByTrainer.get(trainerId);
    if (!entry) continue;

    if (bounds) {
      const istDate = getBookingISTDate(b);
      if (!istDate || istDate < bounds.startDate || istDate > bounds.endDate) {
        continue;
      }
    }

    entry.points += pts;
    entry.completedSessions += 1;
    if (b.kind === "package-session") {
      entry.packageSessions += 1;
    } else {
      entry.demoIntroSessions += 1;
    }
  }

  const ranked = Array.from(statsByTrainer.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.completedSessions !== a.completedSessions) {
      return b.completedSessions - a.completedSessions;
    }
    return a.shortName.localeCompare(b.shortName);
  });

  return ranked.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}
