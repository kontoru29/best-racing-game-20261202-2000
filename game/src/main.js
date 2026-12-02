// Boot and the one loop: input is read every frame, the race advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer and HUD paint
// what is there. The game moves between five screens: title, countdown, racing, paused
// and finished.
//
// ?seed=N fixes the trackside trees and the rivals' wobble. ?shot=start|play|finish|
// drift (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, RACE } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createRace, resetRace, startCountdown, stepRace, playerSpeedKmh, formatTime, PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED } from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_MUTE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const track = createTrack(seed);
const race = createRace(track, seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best finish then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  const ui = { zoom: scene.ui.zoom || 1, focus: scene.ui.focus || race.player, flash: scene.ui.flash || null };
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, ui);
    drawHud(ctx, canvas, race, scene.screen, { best: scene.best, flash: ui.flash });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let flash = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function showFlash(text, sub, seconds) {
    flash = { text, sub: sub || '', until: performance.now() + seconds * 1000 };
  }

  function beginRace() {
    resetRace(race);
    audio.unlock();
    startCountdown(race);
    screen = SCREEN_COUNTDOWN;
    announce('Lights out soon. Three laps of the Cinderloop Circuit.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    audio.fanfare();
    if (race.finishTime > 0 && (best === 0 || race.finishTime < best)) {
      best = race.finishTime;
      saveBest(best);
    }
    announce(`Finished P${race.position} in ${formatTime(race.finishTime)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_PAUSED)) {
      beginRace();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) beginRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (race.phase === PHASE_TITLE) return;
    const event = stepRace(race, input.drive());
    if (event === 'go') {
      screen = SCREEN_PLAY;
      audio.go();
      showFlash('GO!', '', 0.9);
    } else if (event === 'light') {
      audio.light();
    } else if (event === 'lap') {
      showFlash(race.lap === RACE.laps ? 'FINAL LAP' : `LAP ${race.lap}`, race.lap === RACE.laps ? 'Bring it home' : '', 1.4);
      announce(`Lap ${race.lap} of ${RACE.laps}. Position ${race.position}.`);
    } else if (event === 'finish') {
      endRace();
    }
    if (race.phase === PHASE_RACING) {
      audio.update(playerSpeedKmh(race), race.player.drifting, race.player.offTrack);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const ui = { zoom: 1, focus: race.player, flash };
    renderer.draw(race, screen, ui);
    drawHud(ctx, canvas, race, screen, { best, flash });
  }

  // Leaving the tab pauses a running race rather than letting rivals drive unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Cinderloop Grand Prix. Press Space or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
