import test from "node:test";
import assert from "node:assert/strict";
import { isComingSoonApiAllowed, isComingSoonEnabled } from "../launchMode.js";

test("isComingSoonEnabled defaults to true (fail-closed) when missing, empty, or invalid", () => {
  const prev = process.env.COMING_SOON_MODE;
  try {
    delete process.env.COMING_SOON_MODE;
    assert.equal(isComingSoonEnabled(), true);

    process.env.COMING_SOON_MODE = "";
    assert.equal(isComingSoonEnabled(), true);

    process.env.COMING_SOON_MODE = "invalid";
    assert.equal(isComingSoonEnabled(), true);

    process.env.COMING_SOON_MODE = "0";
    assert.equal(isComingSoonEnabled(), true);

    process.env.COMING_SOON_MODE = "true";
    assert.equal(isComingSoonEnabled(), true);
  } finally {
    if (prev === undefined) delete process.env.COMING_SOON_MODE;
    else process.env.COMING_SOON_MODE = prev;
  }
});

test("isComingSoonEnabled returns false only for explicit 'false'", () => {
  const prev = process.env.COMING_SOON_MODE;
  try {
    process.env.COMING_SOON_MODE = "false";
    assert.equal(isComingSoonEnabled(), false);

    process.env.COMING_SOON_MODE = "FALSE";
    assert.equal(isComingSoonEnabled(), false);

    process.env.COMING_SOON_MODE = " false ";
    assert.equal(isComingSoonEnabled(), false);
  } finally {
    if (prev === undefined) delete process.env.COMING_SOON_MODE;
    else process.env.COMING_SOON_MODE = prev;
  }
});

test("isComingSoonApiAllowed restricts APIs to explicitly justified exceptions", () => {
  assert.equal(isComingSoonApiAllowed("/api/webhooks/razorpay"), true);
  assert.equal(isComingSoonApiAllowed("/api/cron/trainer-compliance"), true);

  assert.equal(isComingSoonApiAllowed("/api/auth/session"), false);
  assert.equal(isComingSoonApiAllowed("/api/register"), false);
  assert.equal(isComingSoonApiAllowed("/api/admin/users"), false);
  assert.equal(isComingSoonApiAllowed("/api/trainer/profile"), false);
  assert.equal(isComingSoonApiAllowed("/api/sales/leads/1"), false);
  assert.equal(isComingSoonApiAllowed("/api/trainers/public"), false);
  assert.equal(isComingSoonApiAllowed("/api/videos/public"), false);
  assert.equal(isComingSoonApiAllowed("/api/demo-requests"), false);
  assert.equal(isComingSoonApiAllowed("/api/files/123"), false);
  assert.equal(isComingSoonApiAllowed("/"), false);
});
