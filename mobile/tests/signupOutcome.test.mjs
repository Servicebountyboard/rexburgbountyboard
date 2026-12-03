import assert from "node:assert/strict";
import { test } from "node:test";
import { signupOutcome } from "../src/features/auth/signupOutcome.ts";

test("signup with an ambiguous response gives email and sign-in guidance", () => {
  const notice = signupOutcome(null, null);
  assert.match(notice, /If this address can be registered/);
  assert.match(notice, /Sign in/);
});

test("signup with a session skips email guidance", () => {
  assert.equal(signupOutcome({}, null), null);
});

test("signup preserves explicit auth errors", () => {
  const error = new Error("User already registered");
  assert.throws(() => signupOutcome(null, error), (cause) => cause === error);
});
