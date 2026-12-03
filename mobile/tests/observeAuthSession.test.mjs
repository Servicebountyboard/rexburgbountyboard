import assert from "node:assert/strict";
import { test } from "node:test";
import { observeAuthSession } from "../src/features/auth/observeAuthSession.ts";

function startSessionObserver() {
  const restoration = Promise.withResolvers();
  const updates = [];
  let listener;
  let unsubscribed = false;
  const stop = observeAuthSession({
    getSession: () => restoration.promise,
    onAuthStateChange(callback) {
      listener = callback;
      return { data: { subscription: { unsubscribe: () => { unsubscribed = true; } } } };
    },
  }, (session, error) => updates.push({ session, error }));

  return { restoration, updates, emit: listener, stop, isUnsubscribed: () => unsubscribed };
}

const sessionA = { user: { id: "account-a" } };
const sessionB = { user: { id: "account-b" } };

test("fresh storage stays signed out and a valid stored session restores its own user", async () => {
  for (const session of [null, sessionA]) {
    const observer = startSessionObserver();
    observer.emit("INITIAL_SESSION", session);
    observer.restoration.resolve({ data: { session }, error: null });
    await observer.restoration.promise;
    assert.deepEqual(observer.updates, [{ session, error: null }]);
    observer.stop();
    assert.equal(observer.isUnsubscribed(), true);
  }
});

test("a stale restoration cannot replace sign-out or a different account's sign-in", async () => {
  const observer = startSessionObserver();
  observer.emit("SIGNED_OUT", null);
  observer.emit("SIGNED_IN", sessionB);
  observer.restoration.resolve({ data: { session: sessionA }, error: null });
  await observer.restoration.promise;
  assert.deepEqual(observer.updates, [{ session: null, error: null }, { session: sessionB, error: null }]);
  observer.stop();
});

test("a refresh failure does not expose the stored account", async () => {
  const observer = startSessionObserver();
  observer.restoration.resolve({ data: { session: sessionA }, error: new Error("Refresh token expired") });
  await observer.restoration.promise;
  assert.deepEqual(observer.updates, [{ session: null, error: "Refresh token expired" }]);
  observer.stop();
});
