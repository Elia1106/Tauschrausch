import test from "node:test";
import assert from "node:assert/strict";
import { DemoSessions, sessionSeconds } from "../demo/sessions.mjs";

test("Demo-Sitzungen enden nach 24 Stunden, auch bei regelmässigen Zugriffen", () => {
  let now = 0;
  const sessions = new DemoSessions(() => now);
  assert.equal(sessionSeconds, 86400);
  sessions.set("a", 1);
  sessions.set("b", 2);
  now = 86400000 - 1;
  sessions.set("c", 3);
  assert.equal(sessions.get("a"), 1);
  now++;
  assert.equal(sessions.get("a"), undefined);
  sessions.prune();
  assert.equal(sessions.get("c"), 3);
  sessions.delete("c");
  now = 0;
  for (const token of ["a", "b", "c"])
    assert.equal(sessions.get(token), undefined);
});
