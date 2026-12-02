// Car physics: one arcade model for the player and the rivals. A velocity vector is
// split into a forward part (along the nose) and a lateral part (sideways slide); grip
// pulls the lateral part back to zero, so a car steered hard at speed slides, lays
// skid marks and scrubs speed — the drift that makes the hairpin fun. Grass drags the
// car down and loosens the grip further.

import { nearestSample, onTrack } from './track.js';

/** A fresh car on the grid: facing along the track at sample `index`, offset sideways. */
export function createCar(spec, track, index, lateral) {
  const s = track.samples[index];
  const x = s.x + -Math.sin(s.angle) * lateral;
  const y = s.y + Math.cos(s.angle) * lateral;
  return {
    spec,
    x,
    y,
    angle: s.angle,
    vx: 0,
    vy: 0,
    sample: index,
    offTrack: false,
    drifting: false,
    slip: 0,
    distance: 0,
  };
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/**
 * Advance one car a fixed step. `drive` is { throttle 0..1, brake 0..1, steer -1..1 }.
 * Returns nothing; the car and the `effects` sink (skid marks, dust, sparks) are updated.
 */
export function stepCar(car, drive, dt, track, effects) {
  const spec = car.spec;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let forward = car.vx * fx + car.vy * fy;
  let latX = car.vx - fx * forward;
  let latY = car.vy - fy * forward;

  // Engine and brakes, along the nose.
  if (drive.throttle > 0) forward += spec.accel * drive.throttle * dt * (forward < 0 ? 1.6 : 1);
  if (drive.brake > 0) {
    if (forward > 4) forward -= 620 * drive.brake * dt;
    else forward -= 160 * drive.brake * dt;
  }
  // Rolling drag, and the grass: it saps speed hard.
  forward -= forward * (car.offTrack ? 0.85 : 0.14) * dt;
  forward = clamp(forward, -120, spec.topSpeed);

  // Steering: sharper at low speed, gentler flat-out; no steering while standing still.
  const speedFactor = clamp(Math.abs(forward) / 240, 0, 1) * (1 - 0.45 * clamp(Math.abs(forward) / spec.topSpeed, 0, 1));
  const turn = drive.steer * 3.1 * speedFactor * dt * (forward < 0 ? -1 : 1);
  car.angle += turn;

  // The nose has turned but the velocity has not: re-split the velocity against the
  // new nose, and the sideways part is the slide. Grip pulls that slide back to
  // zero — hard steering at speed loosens the grip, so the car drifts wide and lays
  // rubber. The slide can never add energy: grip only ever shrinks it.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const vx = fx * forward + latX;
  const vy = fy * forward + latY;
  const forward2 = vx * nfx + vy * nfy;
  let slideX = vx - nfx * forward2;
  let slideY = vy - nfy * forward2;
  const hardTurn = Math.abs(drive.steer) > 0.72 && Math.abs(forward) > 240;
  const grip = car.offTrack ? 6.0 : hardTurn ? 5.0 : 12;
  const decay = Math.exp(-grip * dt);
  slideX *= decay;
  slideY *= decay;
  car.vx = nfx * forward2 + slideX;
  car.vy = nfy * forward2 + slideY;
  // The slide adds to the total speed, so cap the whole vector at the top speed.
  const total = Math.hypot(car.vx, car.vy);
  const cap = spec.topSpeed * 1.02;
  if (total > cap) {
    car.vx = (car.vx / total) * cap;
    car.vy = (car.vy / total) * cap;
  }
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.distance += Math.abs(forward) * dt;

  // Where on the circuit is it now, and is it still on the asphalt?
  car.sample = nearestSample(track, car.x, car.y, car.sample);
  car.offTrack = !onTrack(track, car.sample, car.x, car.y);
  car.slip = Math.hypot(slideX, slideY);
  car.drifting = car.slip > 90 && Math.abs(forward) > 260;

  // Skid marks from the rear wheels while sliding, dust when it leaves the asphalt.
  // Each wheel leaves its own line: the mark runs from where the wheel was last step
  // to where it is now, so a drift paints two parallel black lines on the asphalt.
  if (effects) {
    if (car.drifting) {
      const bx = car.x - nfx * spec.length * 0.36;
      const by = car.y - nfy * spec.length * 0.36;
      const px = -nfy * spec.width * 0.32;
      const py = nfx * spec.width * 0.32;
      const lx = bx + px;
      const ly = by + py;
      const rx = bx - px;
      const ry = by - py;
      if (car._skidL) {
        effects.skid(car._skidL.x, car._skidL.y, lx, ly);
        effects.skid(car._skidR.x, car._skidR.y, rx, ry);
      }
      car._skidL = { x: lx, y: ly };
      car._skidR = { x: rx, y: ry };
    } else {
      car._skidL = null;
      car._skidR = null;
    }
    if (car.offTrack && Math.abs(forward) > 160 && effects.dust) {
      effects.dust(car.x - nfx * spec.length * 0.4, car.y - nfy * spec.length * 0.4);
    }
  }
}

/** Speed in km/h, for the HUD: the track's px/s scaled to a road-car number. */
export function speedKmh(car) {
  return Math.round(Math.hypot(car.vx, car.vy) * 0.42);
}
