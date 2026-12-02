// The race itself: the start-light countdown, the laps, the positions, the clock, and
// the skid-mark and dust trails the cars leave behind. It owns every car, steps the
// physics and the AI, and tells the renderer what phase the race is in.

import { RACE, STEP, EFFECTS, PLAYER_CAR, RIVALS } from './config.js';
import { createCar, stepCar, speedKmh } from './car.js';
import { aiDrive } from './ai.js';
import { createRandom } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const GRID_SPACING = 34;
const GRID_LATERAL = 30;

/** Skid marks and dust live here; the renderer draws them, the race fades them. */
export function createEffects() {
  return {
    skids: [],
    puffs: [],
    skid(x1, y1, x2, y2) {
      this.skids.push({ x1, y1, x2, y2, life: 1 });
      if (this.skids.length > EFFECTS.skidMax) this.skids.splice(0, this.skids.length - EFFECTS.skidMax);
    },
    dust(x, y) {
      this.puffs.push({ x, y, life: 1, r: 5 + Math.random() * 7 });
      if (this.puffs.length > EFFECTS.dustMax) this.puffs.splice(0, this.puffs.length - EFFECTS.dustMax);
    },
    fade(dt) {
      for (let i = this.skids.length - 1; i >= 0; i -= 1) {
        this.skids[i].life -= EFFECTS.skidFade * dt;
        if (this.skids[i].life <= 0) this.skids.splice(i, 1);
      }
      for (let i = this.puffs.length - 1; i >= 0; i -= 1) {
        this.puffs[i].life -= 1.6 * dt;
        if (this.puffs[i].life <= 0) this.puffs.splice(i, 1);
      }
    },
  };
}

export function createRace(track, seed) {
  const random = createRandom(seed);
  const effects = createEffects();
  const state = {
    track,
    phase: PHASE_TITLE,
    cars: [],
    player: null,
    progress: [],
    lap: 1,
    position: 4,
    raceTime: 0,
    countdown: 0,
    lightsLit: 0,
    lastLight: -1,
    finished: false,
    finishTime: 0,
    results: null,
    bestLap: 0,
    lapStart: 0,
    lastLapTime: 0,
    shake: 0,
    effects,
    random,
  };
  resetRace(state);
  return state;
}

/** Line the four cars up on the grid behind the start line, player last (P4). */
export function resetRace(state) {
  const track = state.track;
  const start = track.startIndex;
  const cars = [];
  const order = [RIVALS[0], RIVALS[1], RIVALS[2], PLAYER_CAR];
  for (let i = 0; i < order.length; i += 1) {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const index = (start - 14 - row * GRID_SPACING + track.count) % track.count;
    cars.push(createCar(order[i], track, index, side * GRID_LATERAL));
  }
  state.cars = cars;
  state.player = cars[3];
  // Progress is measured in centreline samples from the start line: a car on the grid
  // sits a few samples behind it, and one lap is exactly track.count samples. The
  // signed wrap keeps a grid slot just behind the line at -82, not +425.
  state.progress = cars.map((car) => {
    const rel = (car.sample - track.startIndex + track.count) % track.count;
    return rel > track.count / 2 ? rel - track.count : rel;
  });
  for (const car of cars) car._prevSample = car.sample;
  state.lap = 1;
  state.position = 4;
  state.raceTime = 0;
  state.countdown = 0;
  state.lightsLit = 0;
  state.lastLight = -1;
  state.finished = false;
  state.finishTime = 0;
  state.results = null;
  state.bestLap = 0;
  state.lapStart = 0;
  state.lastLapTime = 0;
  state.shake = 0;
  state.effects.skids.length = 0;
  state.effects.puffs.length = 0;
  state.phase = PHASE_TITLE;
}

/** The countdown begins: three red lights, then green. Returns true on each new light. */
export function startCountdown(state) {
  state.phase = PHASE_COUNTDOWN;
  state.countdown = 0;
  state.lightsLit = 0;
  state.lastLight = -1;
}

/**
 * Advance the race one fixed step. During the countdown the cars hold still; once the
 * lights go green the player drives and the rivals drive themselves. Returns an event
 * string: 'go' when the lights turn green, 'lap' on a lap line, 'finish' at the end.
 */
export function stepRace(state, drive) {
  const track = state.track;
  let event = null;
  if (state.phase === PHASE_COUNTDOWN) {
    state.countdown += STEP;
    const lit = Math.min(RACE.lights, Math.floor(state.countdown / RACE.lightSeconds) + 1);
    if (lit !== state.lightsLit) {
      state.lightsLit = lit;
      state.lastLight = lit;
      event = 'light';
    }
    if (state.countdown >= RACE.lights * RACE.lightSeconds + RACE.countdownHold) {
      state.phase = PHASE_RACING;
      state.raceTime = 0;
      state.lapStart = 0;
      event = 'go';
    }
    return event;
  }
  if (state.phase !== PHASE_RACING) return null;

  state.raceTime += STEP;
  // The player drives; the rivals follow their racing line.
  stepCar(state.player, drive, STEP, track, state.effects);
  for (let i = 0; i < 3; i += 1) {
    const rival = state.cars[i];
    const d = aiDrive(rival, track, state.progress[3], state.progress[i], state.random);
    stepCar(rival, d, STEP, track, state.effects);
  }
  // Cars are solid: push apart any pair that overlaps, so rivals cannot drive
  // through the player (or each other) on the same racing line.
  for (let i = 0; i < 4; i += 1) {
    for (let j = i + 1; j < 4; j += 1) {
      const a = state.cars[i];
      const b = state.cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = 42;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  state.effects.fade(STEP);

  // Unwrapped progress per car: sample deltas, with the wrap handled once per step.
  for (let i = 0; i < 4; i += 1) {
    let delta = state.cars[i].sample - state.cars[i]._prevSample;
    if (delta > track.count / 2) delta -= track.count;
    if (delta < -track.count / 2) delta += track.count;
    state.progress[i] += delta;
    state.cars[i]._prevSample = state.cars[i].sample;
  }
  // The player's lap: progress past the start line counts laps, not raw sample wraps.
  const lap = Math.max(1, Math.min(RACE.laps, Math.floor(state.progress[3] / track.count) + 1));
  if (lap !== state.lap) {
    state.lap = lap;
    state.lastLapTime = state.raceTime - state.lapStart;
    if (state.bestLap === 0 || state.lastLapTime < state.bestLap) state.bestLap = state.lastLapTime;
    state.lapStart = state.raceTime;
    event = 'lap';
  }
  // Positions: most progress wins.
  const order = [0, 1, 2, 3].sort((a, b) => state.progress[b] - state.progress[a]);
  state.position = order.indexOf(3) + 1;

  // Screen shake: hard at speed, harder off the asphalt or sliding.
  const player = state.player;
  const speed = Math.hypot(player.vx, player.vy);
  const target = player.drifting ? 5 : player.offTrack && speed > 160 ? 4 : speed > 420 ? 1.6 : 0;
  state.shake += (target - state.shake) * Math.min(1, STEP * 8);

  // The finish: the player crosses the line for the third time.
  if (state.progress[3] >= track.count * RACE.laps) {
    state.phase = PHASE_FINISHED;
    state.finished = true;
    state.finishTime = state.raceTime;
    const rows = order.map((idx, place) => {
      const car = state.cars[idx];
      const done = idx === 3;
      return {
        place: place + 1,
        name: car.spec.name,
        color: car.spec.color,
        time: done ? state.finishTime : null,
        gap: done ? 0 : ((state.progress[3] - state.progress[idx]) * track.length) / track.count / 560,
      };
    });
    state.results = rows;
    event = 'finish';
  }
  return event;
}

/** The player's speed in km/h, for the HUD and the engine sound. */
export function playerSpeedKmh(state) {
  return speedKmh(state.player);
}

/** The name of the corner the player is nearest, for the HUD callout. */
export function currentCorner(state) {
  const frac = state.player.sample / state.track.count;
  let best = null;
  let bestD = Infinity;
  for (const corner of state.track.corners) {
    let d = Math.abs(frac - corner.at);
    d = Math.min(d, 1 - d);
    if (d < bestD) {
      bestD = d;
      best = corner;
    }
  }
  return bestD < 0.09 ? best.name : null;
}

/** Format seconds as M:SS.t for lap times and the race clock. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
