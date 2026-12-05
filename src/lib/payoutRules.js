// Pure payout rules: per-session, percent-of-package, monthly-fixed.
// Rounds to paise, handles trainer overrides.

export function calculatePayout(booking, trainerProfile) {
  const { kind, status, amount } = booking;
  if (status !== "Completed") return 0;

  const overrides = trainerProfile?.payoutSettings || {};

  // 1. Session payout: intro (fixed) or package (percent or fixed)
  if (kind === "intro") {
    return overrides.introSessionFixed || 20000; // Default 200 INR
  }

  if (kind === "package-session") {
    if (overrides.packageSessionMethod === "percent") {
      const rate = overrides.packageSessionPercent || 60; // 60%
      return Math.round((amount * rate) / 100);
    }
    return overrides.packageSessionFixed || 30000; // Default 300 INR
  }

  return 0;
}

export function getMonthlyFixedPayout(trainerProfile) {
  const overrides = trainerProfile?.payoutSettings || {};
  return overrides.monthlyFixed || 0;
}
