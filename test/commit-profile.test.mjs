import { test } from "node:test";
import assert from "node:assert/strict";
import { profileFromTimestamps, streaks, CHUNKS } from "../scripts/commit-profile.mjs";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const day = (n, hour = 10) => Date.parse("2026-12-12T00:00:00Z") - n * 86400000 + hour * 3600000;

test("no commits gives an empty profile", () => {
  assert.equal(profileFromTimestamps([], NOW).empty, true);
});

test("commits outside the 365 day window are ignored", () => {
  assert.equal(profileFromTimestamps([day(400)], NOW).empty, true);
});

test("streaks counts consecutive active days", () => {
  assert.deepEqual(streaks([10, 11, 12, 20, 30, 31]), [3, 1, 2]);
});

test("profile reduces timestamps to typing-profile fields", () => {
  const stamps = [day(1), day(1, 15), day(2), day(40), day(200), day(201), day(202)];
  const p = profileFromTimestamps(stamps, NOW);
  assert.equal(p.commitCount, 7);
  assert.equal(p.activeDayCount, 6);
  assert.equal(p.rhythmSignature.length, CHUNKS);
  assert.deepEqual(p.burstPattern, [3, 1, 2]);
  assert.equal(p.digraphTimings.length, 5);
  assert.ok(p.pauseFrequency > 0 && p.pauseFrequency <= 0.5);
  assert.ok(p.averageDwellTime >= 50 && p.averageDwellTime <= 200);
});

test("accepts ISO strings and numbers alike", () => {
  const a = profileFromTimestamps([new Date(day(3)).toISOString()], NOW);
  const b = profileFromTimestamps([day(3)], NOW);
  assert.deepEqual(a, b);
});
