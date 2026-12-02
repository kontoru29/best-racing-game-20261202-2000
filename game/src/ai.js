// The three rivals. Each one chases a point ahead on the racing line (its own lateral
// offset, so the field spreads across the road), and each one brakes for the corner it
// can see coming — the good cornering car brakes late and little, the straight-line car
// brakes early and a lot. A gentle rubber band keeps the field close for a whole race:
// a rival far behind the player finds a little extra speed, a rival far ahead eases off.

import { maxCurveAhead, pointAt } from './track.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Wrap an angle difference into (-PI, PI]. */
function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * One rival's drive for this step: { throttle, brake, steer }. `playerProgress` is the
 * player's unwrapped distance along the lap, `ownProgress` the rival's, both in px.
 */
export function aiDrive(car, track, playerProgress, ownProgress, random) {
  const spec = car.spec;
  // The racing line: a point ahead, swaying gently across the road so the rival is not
  // glued to the centre, plus its personal offset.
  const sway = Math.sin(car.distance * 0.004 + spec.offset) * 14;
  const target = pointAt(track, car.sample, 26, spec.offset + sway);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = clamp(angleDiff(desired, car.angle) * 1.9, -1, 1);

  // Corner speed: the sharpest bend ahead sets the speed the rival is willing to carry.
  const curve = maxCurveAhead(track, car.sample, 60);
  // A curvature of ~0.0025 is a hairpin; straights sit near zero.
  const cornerSpeed = 560 - Math.min(1, curve / 0.0026) * 300;
  const targetSpeed = cornerSpeed * spec.cornerSkill;
  const speed = Math.hypot(car.vx, car.vy);

  // Rubber band: up to +9% when half a lap behind the player, -6% when half a lap
  // ahead, so the field stays close for the whole race instead of spreading out
  // over three laps. The catch-up is stronger than the ease-off, so a rival that
  // falls behind genuinely comes back into the fight.
  const gap = playerProgress - ownProgress;
  const band = clamp(gap / (track.count * 0.5), -1, 1);
  const bandSpeed = targetSpeed * (1 + (band > 0 ? band * 0.09 : band * 0.06));
  const cap = spec.topSpeed * spec.straightSkill * (1 + Math.max(0, band) * 0.07);

  let throttle = 0;
  let brake = 0;
  if (speed < Math.min(bandSpeed, cap)) throttle = 1;
  else if (speed > bandSpeed + 26) brake = 0.9;

  // A little human wobble in the steering, seeded per rival, so no two laps look alike.
  const wobble = (random() - 0.5) * 0.06;
  return { throttle, brake, steer: clamp(steer + wobble, -1, 1) };
}
