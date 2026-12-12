export function normalize(value, min, max) {
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

export function profileToSeed(profile) {
  const values = [
    profile.averageDwellTime,
    profile.averageFlightTime,
    profile.dwellTimeVariance,
    profile.wordsPerMinute,
    profile.pauseFrequency,
  ];
  return values.reduce((acc, v, i) => acc + v * (i + 1) * 7.3, 0);
}

export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function generateStrands(profile) {
  const random = seededRandom(profileToSeed(profile));
  const baseHue = (profile.averageDwellTime * 2.5 + profile.wordsPerMinute * 1.8) % 360;
  const strandCount = 3 + Math.floor(normalize(profile.dwellTimeVariance, 0, 5000) * 4);
  const strands = [];

  for (let i = 0; i < strandCount; i++) {
    const rhythmInfluence = profile.rhythmSignature[i % profile.rhythmSignature.length] || 150;
    const burstInfluence = profile.burstPattern[i % profile.burstPattern.length] || 3;

    strands.push({
      hue: (baseHue + i * (360 / strandCount) + random() * 30) % 360,
      saturation: 50 + normalize(rhythmInfluence, 50, 400) * 40,
      lightness: 45 + random() * 25,
      amplitude: 30 + burstInfluence * 8 + random() * 40,
      frequency: 0.005 + normalize(profile.averageFlightTime, 30, 300) * 0.02 + random() * 0.005,
      phase: (i * Math.PI * 2) / strandCount + random() * 0.5,
      thickness: 1.5 + normalize(profile.averageDwellTime, 50, 200) * 3 + random() * 1.5,
    });
  }

  return strands;
}

export function generateVisualConfig(profile) {
  const strands = generateStrands(profile);
  const random = seededRandom(profileToSeed(profile) + 999);
  random();
  return {
    strands,
    symmetry: Math.floor(2 + normalize(profile.pauseFrequency, 0, 0.5) * 6),
    complexity: normalize(profile.flightTimeVariance, 0, 10000) * 0.8 + 0.2,
    particleCount: Math.floor(20 + profile.burstPattern.length * 3 + random() * 30),
  };
}
