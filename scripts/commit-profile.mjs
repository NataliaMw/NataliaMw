const DAY = 86400000;

export const WINDOW_DAYS = 365;
export const CHUNKS = 8;

function mean(values) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function variance(values) {
  const m = mean(values);
  return mean(values.map((v) => (v - m) ** 2));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function dayIndex(ms) {
  return Math.floor(ms / DAY);
}

export function streaks(activeDays) {
  const runs = [];
  let run = 0;
  for (let i = 0; i < activeDays.length; i++) {
    run = i > 0 && activeDays[i] - activeDays[i - 1] === 1 ? run + 1 : 1;
    if (i === activeDays.length - 1 || activeDays[i + 1] - activeDays[i] !== 1) runs.push(run);
  }
  return runs;
}

export function profileFromTimestamps(timestamps, now) {
  const end = dayIndex(now);
  const start = end - WINDOW_DAYS + 1;
  const times = timestamps
    .map((t) => (typeof t === "number" ? t : Date.parse(t)))
    .filter((t) => Number.isFinite(t) && dayIndex(t) >= start && dayIndex(t) <= end)
    .sort((a, b) => a - b);

  if (times.length === 0) return { empty: true, commitCount: 0, activeDayCount: 0 };

  const perDay = new Map();
  for (const t of times) perDay.set(dayIndex(t), (perDay.get(dayIndex(t)) || 0) + 1);
  const activeDays = [...perDay.keys()].sort((a, b) => a - b);
  const counts = activeDays.map((d) => perDay.get(d));
  const gaps = activeDays.slice(1).map((d, i) => d - activeDays[i]);
  const runs = streaks(activeDays);

  const chunkLength = WINDOW_DAYS / CHUNKS;
  const chunkTotals = new Array(CHUNKS).fill(0);
  for (const t of times) {
    const chunk = Math.min(CHUNKS - 1, Math.floor((dayIndex(t) - start) / chunkLength));
    chunkTotals[chunk] += 1;
  }
  const peak = Math.max(...chunkTotals);

  const flightOf = (gapDays) => 30 + (Math.min(gapDays, 30) / 30) * 270;

  return {
    empty: false,
    commitCount: times.length,
    activeDayCount: activeDays.length,
    averageDwellTime: clamp(50 + (mean(counts) - 1) * 12, 50, 200),
    dwellTimeVariance: clamp(variance(counts) * 120, 0, 5000),
    averageFlightTime: flightOf(mean(gaps)),
    flightTimeVariance: clamp(variance(gaps) * 15, 0, 10000),
    wordsPerMinute: clamp(20 + (activeDays.length / WINDOW_DAYS) * 400, 20, 120),
    pauseFrequency: gaps.length ? gaps.filter((g) => g > 7).length / gaps.length / 2 : 0,
    rhythmSignature: chunkTotals.map((n) => 80 + (peak ? n / peak : 0) * 320),
    burstPattern: runs,
    digraphTimings: gaps.slice(-40).map((g, i) => ({ pair: `gap${i}`, flightTime: flightOf(g) })),
  };
}
