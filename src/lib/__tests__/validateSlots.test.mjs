import test from "node:test";
import assert from "node:assert/strict";
import { minBookableDateIST, validateSlots } from "../validateSlots.js";

test("minBookableDateIST returns tomorrow in IST across month and year boundaries", () => {
  // 2026-12-14 11:00 IST (05:30 UTC) -> 2026-12-15
  assert.equal(minBookableDateIST(new Date("2026-12-14T05:30:00Z")), "2026-12-15");

  // 2026-12-31 20:00 IST (14:30 UTC) -> 2027-01-01
  assert.equal(minBookableDateIST(new Date("2026-12-31T14:30:00Z")), "2027-01-01");
});

test("validateSlots rejects today and past dates, and accepts tomorrow or later", () => {
  // 2026-12-14 11:00 IST
  const now = new Date("2026-12-14T05:30:00Z");

  // Same day later in the evening must be rejected
  assert.match(
    validateSlots([{ date: "2026-12-14", time: "21:00" }], now),
    /tomorrow or a later date/
  );

  // Secondary slot set to today must also be rejected
  assert.match(
    validateSlots(
      [
        { date: "2026-12-15", time: "10:00" },
        { date: "2026-12-14", time: "18:00" },
      ],
      now
    ),
    /Second choice:.*tomorrow or a later date/
  );

  // Yesterday rejected
  assert.match(
    validateSlots([{ date: "2026-12-13", time: "10:00" }], now),
    /tomorrow or a later date/
  );

  // Tomorrow and distinct later date accepted
  assert.equal(
    validateSlots(
      [
        { date: "2026-12-15", time: "08:00" },
        { date: "2026-12-16", time: "17:00" },
      ],
      now
    ),
    ""
  );
});
