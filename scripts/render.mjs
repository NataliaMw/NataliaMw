import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { allTimestamps } from "./fetch-commits.mjs";
import { profileFromTimestamps, WINDOW_DAYS } from "./commit-profile.mjs";
import { renderHelixSvg } from "./helix-svg.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOGIN = process.env.PROFILE_LOGIN || "NataliaMw";
const AUTHOR_NAMES = ["NataliaMw", "Natalia Mawyin"];

export function bumpImageDate(readme, isoDate) {
  return readme.replace(/(assets\/rhythm\.svg\?d=)[0-9-]*/, `$1${isoDate}`);
}

async function main() {
  const now = Date.now();
  const sinceIso = new Date(now - WINDOW_DAYS * 86400000).toISOString();
  const { repoCount, timestamps } = await allTimestamps({
    login: LOGIN,
    names: AUTHOR_NAMES,
    skip: LOGIN,
    sinceIso,
    token: process.env.GITHUB_TOKEN,
  });
  const profile = profileFromTimestamps(timestamps, now);
  await writeFile(join(root, "assets", "rhythm.svg"), renderHelixSvg(profile));

  const readmePath = join(root, "README.md");
  const today = new Date(now).toISOString().slice(0, 10);
  await writeFile(readmePath, bumpImageDate(await readFile(readmePath, "utf8"), today));

  console.log(`repos ${repoCount}, commits ${profile.commitCount}, active days ${profile.activeDayCount}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
