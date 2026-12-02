// A small seeded random number generator (mulberry32): the same seed gives the same
// trackside trees, the same rival behaviour and the same screenshot, every time.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random integer in [min, max), from the seeded generator. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** A random value in [min, max), from the seeded generator. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}
