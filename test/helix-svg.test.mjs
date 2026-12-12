import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { renderHelixSvg } from "../scripts/helix-svg.mjs";
import { profileFromTimestamps } from "../scripts/commit-profile.mjs";
import { bumpImageDate } from "../scripts/render.mjs";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const DAY = 86400000;
const FIXTURE = [0, 1, 2, 9, 10, 31, 32, 33, 34, 80, 81, 150, 151, 152, 260, 300, 301].flatMap((n, i) =>
  Array.from({ length: (i % 3) + 1 }, (_, k) => NOW - n * DAY - k * 3600000),
);

const svg = renderHelixSvg(profileFromTimestamps(FIXTURE, NOW));

test("same input gives byte-identical output", () => {
  assert.equal(renderHelixSvg(profileFromTimestamps(FIXTURE, NOW)), svg);
});


test("output matches the stored snapshot", () => {
  const file = new URL("./snapshot.svg", import.meta.url);
  if (process.env.UPDATE_SNAPSHOT) writeFileSync(file, svg);
  assert.equal(svg, readFileSync(file, "utf8"));
});

test("different timing gives a different drawing", () => {
  const other = renderHelixSvg(profileFromTimestamps(FIXTURE.slice(0, 20), NOW));
  assert.notEqual(other, svg);
});

test("svg is self-contained and safe", () => {
  assert.equal((svg.match(/<style>/g) || []).length, 1);
  assert.ok(svg.includes("prefers-color-scheme:dark"));
  assert.ok(svg.includes("prefers-reduced-motion:reduce"));
  assert.ok(!/<script|foreignObject|href=|<image|url\(|@import/i.test(svg));
  assert.ok(!/<text/.test(svg));
});

test("svg is balanced xml and under 60 KB", () => {
  assert.ok(svg.startsWith("<svg ") && svg.trimEnd().endsWith("</svg>"));
  const opens = (svg.match(/<(?!\/|\?|!)[a-zA-Z]+/g) || []).length;
  const closes = (svg.match(/<\/[a-zA-Z]+>/g) || []).length;
  const selfClosed = (svg.match(/\/>/g) || []).length;
  assert.equal(opens, closes + selfClosed);
  assert.ok(Buffer.byteLength(svg) < 60000);
});

test("no coordinate is NaN", () => {
  assert.ok(!/NaN|undefined|Infinity/.test(svg));
});

test("empty input renders a calm single strand instead of crashing", () => {
  const calm = renderHelixSvg(profileFromTimestamps([], NOW));
  assert.equal((calm.match(/class="strand/g) || []).length, 1);
  assert.ok(calm.includes("prefers-reduced-motion:reduce"));
  assert.ok(!/NaN|undefined/.test(calm));
});

test("bumpImageDate rewrites only the image query", () => {
  const out = bumpImageDate('<img src="assets/rhythm.svg?d=2020-01-01"> assets/other.svg', "2026-12-14");
  assert.equal(out, '<img src="assets/rhythm.svg?d=2026-12-14"> assets/other.svg');
});
