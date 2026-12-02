// Cinderloop Grand Prix — every tuning number and colour in one place.
// The game draws in a fixed 1280x800 logical frame; the renderer scales it to the
// window, so no rule below depends on the screen size. The track itself lives in a
// bigger world (about 2400x1600) and the camera follows the player's car.

export const VIEW = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full race: laps to win, and the start-light sequence before the green. */
export const RACE = {
  laps: 3,
  lights: 3,
  lightSeconds: 0.7,
  countdownHold: 0.4,
};

/** The player's car: a nimble single-seater with a short wheelbase. */
export const PLAYER = {
  length: 46,
  width: 24,
  accel: 340,
  brake: 620,
  reverseAccel: 160,
  topSpeed: 560,
  reverseTop: 120,
  steerRate: 3.1,
  grip: 7.5,
  driftGrip: 3.2,
  offTrackGrip: 4.0,
  offTrackDrag: 0.55,
};

/** The three AI rivals, each with a different driving character. */
export const RIVALS = [
  {
    name: 'MIRA',
    color: '#ffb020',
    dark: '#c47f00',
    length: 46,
    width: 24,
    topSpeed: 548,
    accel: 330,
    cornerSkill: 0.92,
    straightSkill: 1.0,
    aggression: 0.55,
    offset: -26,
  },
  {
    name: 'BRAM',
    color: '#3fa7ff',
    dark: '#1d6fc4',
    length: 50,
    width: 26,
    topSpeed: 572,
    accel: 315,
    cornerSkill: 0.78,
    straightSkill: 1.06,
    aggression: 0.8,
    offset: 24,
  },
  {
    name: 'SABLE',
    color: '#b678f0',
    dark: '#7d3fc4',
    length: 44,
    width: 22,
    topSpeed: 536,
    accel: 345,
    cornerSkill: 1.0,
    straightSkill: 0.96,
    aggression: 0.4,
    offset: 0,
  },
];

export const PLAYER_CAR = {
  name: 'YOU',
  color: '#ff4d4d',
  dark: '#b81f1f',
  length: PLAYER.length,
  width: PLAYER.width,
  topSpeed: PLAYER.topSpeed,
  accel: PLAYER.accel,
  cornerSkill: 1,
  straightSkill: 1,
  aggression: 0,
  offset: 0,
};

/** How far ahead (in track samples) each system looks. */
export const LOOK = {
  aiTarget: 26,
  aiBrake: 60,
  playerProgressWindow: 48,
};

/** Skid marks, dust and sparks: how many live at once, how fast they fade. Marks fade
 * slowly enough that a drift is still readable a corner later. */
export const EFFECTS = {
  skidMax: 560,
  skidFade: 0.26,
  dustMax: 160,
  sparkMax: 60,
  shakeMax: 7,
};

export const PALETTE = {
  grass: '#3f7d3a',
  grassDark: '#356b31',
  grassLight: '#4a8f44',
  track: '#4a4a52',
  trackEdge: '#e8e8e8',
  trackLine: '#f5d90a',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2f2f2',
  runoff: '#c9a86a',
  lake: '#3d7ea6',
  sand: '#d9c27a',
  tree: '#1f5c2a',
  treeLight: '#2f7d3a',
  grandstand: '#8a5a2b',
  tyre: '#22242a',
  hudPanel: 'rgba(12, 16, 24, 0.78)',
  hudText: '#f4f6f8',
  hudMuted: '#9aa5b1',
  hudAccent: '#ffd23d',
  lightRed: '#ff2e2e',
  lightOff: '#4a2020',
  lightGreen: '#2eff5e',
  banner: '#ffd23d',
};

/** The font stack for every HUD label and banner. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best finish is kept between visits (this browser only). */
export const BEST_KEY = 'cinderloop.best';
