import { generateVisualConfig, normalize, profileToSeed, seededRandom } from "./typedna-core.mjs";

export const WIDTH = 640;
export const HEIGHT = 380;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;
const MAX_RADIUS = 160;
const STEPS = 240;
const PARTICLE_STRETCH = 1.55;

const f = (n) => Math.round(n * 10) / 10;
const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;

function strandPath(strand, symmetry, amplitude) {
  const totalAngle = Math.PI * 2 * symmetry;
  const points = [];
  let length = 0;
  let previous = null;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const angle = t * totalAngle + strand.phase;
    const wobble = Math.sin(t * Math.PI * 4 + strand.phase) * amplitude;
    const radius = t * MAX_RADIUS + wobble;
    const x = f(CX + Math.cos(angle) * radius);
    const y = f(CY + Math.sin(angle) * radius);
    if (previous) length += Math.hypot(x - previous[0], y - previous[1]);
    previous = [x, y];
    points.push(`${x} ${y}`);
  }
  return { d: `M${points.join("L")}`, length: Math.ceil(length) + 2 };
}

function bridges(profile, strands, symmetry, amplitudes) {
  if (strands.length < 2) return [];
  const count = Math.min(profile.digraphTimings.length, 40);
  const totalAngle = Math.PI * 2 * symmetry;
  const lines = [];
  for (let k = 0; k < count; k++) {
    const a = strands[k % strands.length];
    const b = strands[(k + 1) % strands.length];
    const ia = k % strands.length;
    const ib = (k + 1) % strands.length;
    const flight = profile.digraphTimings[k].flightTime;
    const t = (k + 1) / (count + 1);
    const base = t * totalAngle;
    const r1 = t * MAX_RADIUS + Math.sin(t * Math.PI * 4 + a.phase) * amplitudes[0];
    const r2 = t * MAX_RADIUS + Math.sin(t * Math.PI * 4 + b.phase) * amplitudes[ib];
    const weight = normalize(flight, 30, 300);
    lines.push({
      x1: f(CX + Math.cos(base + a.phase) * r1),
      y1: f(CY + Math.sin(base + a.phase) * r1),
      x2: f(CX + Math.cos(base + b.phase) * r2),
      y2: f(CY + Math.sin(base + b.phase) * r2),
      opacity: f((weight * 0.45 + 0.35) * 100) / 100,
      width: f(0.6 + weight * 1.6),
    });
  }
  return lines;
}

function ring(profile, hue) {
  const signature = profile.rhythmSignature;
  const segments = 128;
  const points = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2 - Math.PI / 2;
    const at = (i / segments) * signature.length;
    const lo = Math.floor(at) % signature.length;
    const hi = (lo + 1) % signature.length;
    const ease = (1 - Math.cos((at - Math.floor(at)) * Math.PI)) / 2;
    const value = signature[lo] * (1 - ease) + signature[hi] * ease;
    const r = MAX_RADIUS * 1.04 + normalize(value, 80, 400) * 16;
    points.push(`${f(CX + Math.cos(angle) * r)} ${f(CY + Math.sin(angle) * r)}`);
  }
  return { d: `M${points.join("L")}Z`, hue };
}

function particles(profile, config) {
  const random = seededRandom(profileToSeed(profile) + 42);
  const dots = [];
  for (let i = 0; i < config.particleCount; i++) {
    const angle = random() * Math.PI * 2;
    const dist = random() * MAX_RADIUS * 1.25;
    const size = 1 + random() * 1.8;
    const opacity = 0.15 + random() * 0.4;
    dots.push({
      cx: f(CX + Math.cos(angle) * dist * PARTICLE_STRETCH),
      cy: f(CY + Math.sin(angle) * dist),
      r: f(size),
      opacity: f(opacity * 100) / 100,
      strand: i % config.strands.length,
    });
  }
  return dots;
}

const MOTION = `
@keyframes draw{from{stroke-dashoffset:var(--len)}to{stroke-dashoffset:0}}
@keyframes turn{to{transform:rotate(360deg)}}
@keyframes breathe{0%,100%{opacity:.55}50%{opacity:1}}
.strand{stroke-dasharray:var(--len);stroke-dashoffset:0;animation:draw 3.2s ease-out both}
.turn{transform-origin:${CX}px ${CY}px;animation:turn 240s linear infinite}
.bridges{animation:breathe 14s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.strand,.turn,.bridges{animation:none}}`;

function colorRules(strands, scheme) {
  const lit = scheme === "dark" ? [66, 78] : [30, 44];
  const sat = scheme === "dark" ? 0.75 : 1;
  const rules = strands.map((s, i) => {
    const l = lit[0] + ((s.lightness - 45) / 25) * (lit[1] - lit[0]);
    const color = hsl(s.hue, s.saturation * sat, l);
    return `.c${i}{stroke:${color}}.p${i}{fill:${color}}`;
  });
  const bridge = scheme === "dark" ? "hsl(210 20% 75%)" : "hsl(220 25% 35%)";
  const core = scheme === "dark" ? "hsl(0 0% 92%)" : "hsl(220 30% 20%)";
  rules.push(`.bridge{stroke:${bridge}}.ring{stroke:${bridge}}.core{fill:${core}}`);
  return rules.join("");
}

function style(strands) {
  return `<style>${colorRules(strands, "light")}${MOTION}@media (prefers-color-scheme:dark){${colorRules(strands, "dark")}}</style>`;
}

function calmStill() {
  const strand = { hue: 215, saturation: 45, lightness: 55, phase: 0, thickness: 2 };
  const { d, length } = strandPath(strand, 2, 12);
  const strands = [strand];
  return svgShell(
    strands,
    `<g class="turn"><path class="strand c0" d="${d}" style="--len:${length}" fill="none" stroke-width="2" stroke-linecap="round" stroke-opacity=".8"/></g><circle class="core" cx="${CX}" cy="${CY}" r="3"/>`,
  );
}

function svgShell(strands, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img">${style(strands)}${body}</svg>\n`;
}

export function renderHelixSvg(profile) {
  if (profile.empty) return calmStill();

  const config = generateVisualConfig(profile);
  const { strands, symmetry } = config;
  const cap = MAX_RADIUS * 0.28;
  const amplitudes = strands.map((s) => Math.min(s.amplitude * 0.45, cap));

  const strandPaths = strands
    .map((s, i) => {
      const { d, length } = strandPath(s, symmetry, amplitudes[i]);
      return `<path class="strand c${i}" d="${d}" fill="none" stroke-width="${f(s.thickness * 0.5)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".7" style="--len:${length};animation-delay:${f(i * 0.35)}s"/>`;
    })
    .join("");

  const bridgeLines = bridges(profile, strands, symmetry, amplitudes)
    .map((b) => `<line class="bridge" x1="${b.x1}" y1="${b.y1}" x2="${b.x2}" y2="${b.y2}" stroke-width="${b.width}" stroke-opacity="${b.opacity}"/>`)
    .join("");

  const ringShape = ring(profile, strands[0].hue);
  const dots = particles(profile, config)
    .map((p) => `<circle class="p${p.strand}" cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill-opacity="${p.opacity}"/>`)
    .join("");

  const body =
    `<g>${dots}</g>` +
    `<g class="turn"><path class="ring" d="${ringShape.d}" fill="none" stroke-width="1" stroke-opacity=".3"/>` +
    `<g class="bridges">${bridgeLines}</g>${strandPaths}</g>` +
    `<circle class="core" cx="${CX}" cy="${CY}" r="3.5" fill-opacity=".9"/>`;

  return svgShell(strands, body);
}
