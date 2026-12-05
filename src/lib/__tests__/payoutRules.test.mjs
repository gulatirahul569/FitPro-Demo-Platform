import test from "node:test";
import assert from "node:assert";
import { calculatePayout, getMonthlyFixedPayout } from "../payoutRules.js";

test("calculatePayout handles intro and package sessions correctly", () => {
  const trainer = { payoutSettings: { introSessionFixed: 25000, packageSessionFixed: 35000 } };

  const intro = calculatePayout({ kind: "intro", status: "Completed", amount: 100000 }, trainer);
  assert.strictEqual(intro, 25000);

  const pending = calculatePayout({ kind: "intro", status: "Confirmed", amount: 100000 }, trainer);
  assert.strictEqual(pending, 0);

  const pkgPercent = calculatePayout(
    { kind: "package-session", status: "Completed", amount: 1000000 },
    { payoutSettings: { packageSessionMethod: "percent", packageSessionPercent: 50 } }
  );
  assert.strictEqual(pkgPercent, 500000);
});

test("getMonthlyFixedPayout reads monthly fixed override", () => {
  assert.strictEqual(getMonthlyFixedPayout({ payoutSettings: { monthlyFixed: 1500000 } }), 1500000);
  assert.strictEqual(getMonthlyFixedPayout({}), 0);
});
