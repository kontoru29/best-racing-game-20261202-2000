// The screenshot scenes behind ?shot=start|play|finish|drift. Each one plays the real
// rules forward from a fresh race for a fixed number of steps, the player's car steered
// by the same autopilot the rivals use, so the frame is what a real race looks like and
// the same seed always gives the same frame. Nothing here depends on real elapsed time.

import { STEP, RACE } from './config.js';
import { aiDrive } from './ai.js';
import { pointAt } from './track.js';
import { startCountdown, stepRace, PHASE_RACING, PHASE_FINISHED } from './race.js';
import { SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_OVER } from './render.js';

/** Steer the player's car with the rival autopilot, so a scene drives itself. */
function autopilot(state) {
  return aiDrive(state.player, state.track, state.progress[3], state.progress[3], state.random);
}

/** Run the countdown to green, then race `steps` steps on autopilot. */
function raceSteps(state, steps) {
  startCountdown(state);
  let guard = 0;
  while (state.phase !== PHASE_RACING && guard < 600) {
    stepRace(state, { throttle: 0, brake: 0, steer: 0 });
    guard += 1;
  }
  for (let i = 0; i < steps; i += 1) {
    stepRace(state, autopilot(state));
    if (state.phase === PHASE_FINISHED) break;
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it, the camera
 * framing, and the best finish to show. Unknown names stage the start scene.
 */
export function stageShot(name, state) {
  const track = state.track;
  if (name === 'play') {
    // Mid-race, lap 2, flat out on the lakeside straight.
    raceSteps(state, Math.round(30 / STEP));
    return {
      screen: SCREEN_PLAY,
      ui: { zoom: 1, flash: null },
      best: 0,
    };
  }
  if (name === 'finish') {
    // Race the whole three laps on autopilot and freeze on the results screen.
    // The camera looks a little way past the line, so the chequered line and the
    // cars at it show beside the results table instead of hiding behind it.
    // (Samples run about 15 px apart here, so 31 samples is roughly one screen
    // third ahead — 60 put the player clean off the left edge.)
    raceSteps(state, Math.round(240 / STEP));
    const ahead = pointAt(track, state.player.sample, 31, 0);
    return {
      screen: state.phase === PHASE_FINISHED ? SCREEN_OVER : SCREEN_PLAY,
      ui: { zoom: 1, focus: { x: ahead.x, y: ahead.y }, flash: null },
      best: state.finished ? state.finishTime : 0,
    };
  }
  if (name === 'drift') {
    // The Long Left, taken too fast: the player slides wide through the sweeping
    // left-hander, both rear tyres painting black lines on the asphalt.
    const longLeft = Math.floor(track.corners[4].at * track.count);
    const index = (longLeft - 24 + track.count) % track.count;
    const s = track.samples[index];
    state.phase = PHASE_RACING;
    state.raceTime = 0;
    state.lapStart = 0;
    const player = state.player;
    // Start nearer the middle of the road, so the slide carries the car across
    // the asphalt toward the inside instead of off the outside edge.
    player.x = s.x + -Math.sin(s.angle) * 32;
    player.y = s.y + Math.cos(s.angle) * 32;
    player.angle = s.angle;
    player.vx = Math.cos(s.angle) * 380;
    player.vy = Math.sin(s.angle) * 380;
    player.sample = index;
    player._prevSample = index;
    state.progress[3] = index - track.startIndex;
    // Rivals race on, so the frame is a race, not a still life. Hold the slide
    // through the bend: the nose turns with the road, the tail hangs out behind.
    // A slide of this length paints a long twin arc of rubber and still ends on
    // the asphalt; 0.85 s carried the car onto the grass.
    for (let i = 0; i < Math.round(0.8 / STEP); i += 1) {
      stepRace(state, { throttle: 1, brake: 0, steer: -0.8 });
      if (state.phase === PHASE_FINISHED) break;
    }
    return {
      screen: SCREEN_PLAY,
      ui: { zoom: 1.05, flash: null },
      best: 0,
    };
  }
  // start: the grid, two red lights lit, the whole field waiting for the third.
  // Zoomed tighter than the whole circuit so the grid, the chequered line and
  // the cars fill the frame instead of a field of empty grass.
  state.countdown = 0;
  state.phase = 'countdown';
  state.countdown = 0.75;
  state.lightsLit = 2;
  state.lastLight = 2;
  return {
    screen: SCREEN_COUNTDOWN,
    ui: { zoom: 0.74, focus: state.player, flash: null },
    best: 0,
  };
}
