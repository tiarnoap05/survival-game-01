// Seeded random numbers for SPORELIGHT: one tiny deterministic generator so a
// world (and every staged screenshot) can be rebuilt from a single seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an element from an array with a seeded roll.
export function pick(rand, array) {
  return array[Math.floor(rand() * array.length)];
}

// A value in [min, max) from a seeded roll.
export function range(rand, min, max) {
  return min + rand() * (max - min);
}

// An integer in [min, max] from a seeded roll.
export function rangeInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}
