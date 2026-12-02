// Cinderloop Circuit: the track itself. A closed loop drawn through control points
// with a Catmull-Rom spline, sampled into a dense centreline the cars, the AI and the
// renderer all share. It also owns the landmarks that make the circuit recognisable:
// Heron Lake inside the top bend, the old windmill on the infield, the grandstand on
// the start straight, and the tyre stacks guarding the hairpin.

import { createRandom, randomRange } from './random.js';

/** The control points of the circuit, in world coordinates (clockwise). */
export const CONTROL_POINTS = [
  { x: 520, y: 1290 }, // start/finish straight, bottom
  { x: 1080, y: 1310 },
  { x: 1680, y: 1250 },
  { x: 2030, y: 1080 }, // Turn 1, Heron Hairpin approach
  { x: 2140, y: 720 }, // Heron Hairpin (tight, rewards early braking)
  { x: 2020, y: 420 },
  { x: 1620, y: 310 }, // lakeside straight
  { x: 1240, y: 400 }, // the Esses
  { x: 940, y: 300 },
  { x: 560, y: 430 }, // Windmill Bend
  { x: 360, y: 780 }, // the long left-hander
  { x: 390, y: 1120 },
];

/** The named corners, for the HUD corner callouts and the track map. */
export const CORNERS = [
  { name: 'HERON HAIRPIN', at: 0.335 },
  { name: 'LAKESIDE', at: 0.47 },
  { name: 'THE ESSES', at: 0.60 },
  { name: 'WINDMILL BEND', at: 0.74 },
  { name: 'LONG LEFT', at: 0.88 },
];

export const TRACK_WIDTH = 124;
export const HALF_WIDTH = TRACK_WIDTH / 2;

/** Landmarks placed in world coordinates (fixed, not random). */
export const LANDMARKS = {
  lake: { x: 1560, y: 560, rx: 260, ry: 130 },
  windmill: { x: 880, y: 820 },
  grandstand: { x: 700, y: 1400, w: 420, h: 46 },
  startLine: null, // filled in by createTrack: the sample index of the start/finish line
};

/** One Catmull-Rom segment between p1 and p2, with p0 and p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/** The circuit is designed at this size, then scaled up so a lap takes real time. */
const SCALE = 1.3;
const CENTRE = { x: 1250, y: 805 };
function scalePoint(p) {
  return { x: CENTRE.x + (p.x - CENTRE.x) * SCALE, y: CENTRE.y + (p.y - CENTRE.y) * SCALE };
}

/**
 * Build the track: dense centreline samples (about one every 7 px), each with its
 * tangent, its curvature ahead, and its distance along the lap; plus the scenery
 * (trees, tyre stacks) seeded so the same seed always plants the same trees.
 */
export function createTrack(seed) {
  const points = CONTROL_POINTS.map(scalePoint);
  const count = points.length;
  const raw = [];
  const perSegment = 48;
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let s = 0; s < perSegment; s += 1) raw.push(catmullRom(p0, p1, p2, p3, s / perSegment));
  }
  // Resample to near-even spacing so distance along the track is honest.
  const samples = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    acc += len;
    if (acc >= 7 || samples.length === 0) {
      samples.push({ x: a.x, y: a.y, s: 0, angle: 0, curve: 0 });
      acc = 0;
    }
  }
  const n = samples.length;
  let total = 0;
  for (let i = 0; i < n; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    a.s = total;
    a.angle = Math.atan2(dy, dx);
    total += Math.hypot(dx, dy);
  }
  // Curvature ahead: how sharply the track bends in the next stretch, as a turn rate.
  for (let i = 0; i < n; i += 1) {
    const ahead = samples[(i + 24) % n];
    const behind = samples[(i - 24 + n) % n];
    let turn = ahead.angle - behind.angle;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    samples[i].curve = Math.abs(turn) / (ahead.s - behind.s + (ahead.s < behind.s ? total : 0));
  }

  // The start/finish line sits on the bottom straight, at the first control point.
  let startIndex = 0;
  let best = Infinity;
  const startPt = scalePoint(CONTROL_POINTS[0]);
  for (let i = 0; i < n; i += 1) {
    const d = Math.hypot(samples[i].x - startPt.x, samples[i].y - startPt.y);
    if (d < best) {
      best = d;
      startIndex = i;
    }
  }

  // Landmarks, scaled with the circuit.
  const lake = {
    x: CENTRE.x + (LANDMARKS.lake.x - CENTRE.x) * SCALE,
    y: CENTRE.y + (LANDMARKS.lake.y - CENTRE.y) * SCALE,
    rx: LANDMARKS.lake.rx * SCALE,
    ry: LANDMARKS.lake.ry * SCALE,
  };
  const windmill = scalePoint(LANDMARKS.windmill);
  const grandstand = {
    x: CENTRE.x + (LANDMARKS.grandstand.x - CENTRE.x) * SCALE,
    y: CENTRE.y + (LANDMARKS.grandstand.y - CENTRE.y) * SCALE,
    w: LANDMARKS.grandstand.w * SCALE,
    h: LANDMARKS.grandstand.h * SCALE,
  };
  const landmarks = { lake, windmill, grandstand, startLine: startIndex };

  // The world bounds, from the scaled circuit with room for the scenery around it.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const bounds = { minX: minX - 170, minY: minY - 170, maxX: maxX + 170, maxY: maxY + 170 };

  // Trees: seeded, scattered on the grass, never on the track or the lake.
  const random = createRandom(seed ^ 0x5eed);
  const trees = [];
  for (let tries = 0; tries < 1200 && trees.length < 190; tries += 1) {
    const x = randomRange(random, bounds.minX + 40, bounds.maxX - 40);
    const y = randomRange(random, bounds.minY + 40, bounds.maxY - 40);
    if (distanceToTrack(samples, x, y) < HALF_WIDTH + 46) continue;
    const lx = (x - lake.x) / (lake.rx + 30);
    const ly = (y - lake.y) / (lake.ry + 30);
    if (lx * lx + ly * ly < 1) continue;
    if (Math.hypot(x - windmill.x, y - windmill.y) < 90) continue;
    trees.push({ x, y, r: randomRange(random, 13, 22), shade: random() });
  }
  // Tyre stacks guard the outside of the hairpin and the Esses.
  const tyres = [];
  for (const frac of [0.32, 0.345, 0.36, 0.585, 0.615]) {
    const idx = Math.floor(frac * n);
    const s = samples[idx];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    for (let k = -2; k <= 2; k += 1) {
      tyres.push({ x: s.x + nx * (HALF_WIDTH + 26) + Math.cos(s.angle) * k * 22, y: s.y + ny * (HALF_WIDTH + 26) + Math.sin(s.angle) * k * 22 });
    }
  }

  return {
    samples,
    count: n,
    length: total,
    startIndex,
    width: TRACK_WIDTH,
    halfWidth: HALF_WIDTH,
    corners: CORNERS,
    landmarks,
    trees,
    tyres,
    bounds,
  };
}

/** Distance from a point to the nearest centreline sample (brute force, for scenery). */
function distanceToTrack(samples, x, y) {
  let best = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/**
 * The nearest centreline sample to (x, y), searched in a window around `hint` so a car
 * moving forward never snaps backwards across the loop. Returns the sample index.
 */
export function nearestSample(track, x, y, hint) {
  const n = track.count;
  let best = hint;
  let bestD = Infinity;
  for (let k = -6; k <= 52; k += 1) {
    const i = (hint + k + n) % n;
    const s = track.samples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Signed distance from the centreline at sample `i`: negative is left of travel. */
export function lateralOffset(track, i, x, y) {
  const s = track.samples[i];
  const dx = x - s.x;
  const dy = y - s.y;
  return dx * -Math.sin(s.angle) + dy * Math.cos(s.angle);
}

/** True when (x, y) is on the asphalt (inside the track edges, with a small margin). */
export function onTrack(track, i, x, y) {
  return Math.abs(lateralOffset(track, i, x, y)) <= track.halfWidth - 4;
}

/** World position of a point `ahead` samples past index `i`, offset sideways by `lat`. */
export function pointAt(track, i, ahead, lat) {
  const s = track.samples[(i + ahead + track.count) % track.count];
  return {
    x: s.x + -Math.sin(s.angle) * lat,
    y: s.y + Math.cos(s.angle) * lat,
    angle: s.angle,
  };
}

/** The sharpest bend in the next `ahead` samples, as a curvature (0 = straight). */
export function maxCurveAhead(track, i, ahead) {
  let worst = 0;
  for (let k = 0; k < ahead; k += 1) {
    const c = track.samples[(i + k) % track.count].curve;
    if (c > worst) worst = c;
  }
  return worst;
}
