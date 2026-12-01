/**
 * Neon Breaker — seeded random number generator.
 *
 * A tiny mulberry32 generator so the screenshot poses (and any future
 * seeded wave layout) are reproducible: the same seed always builds the
 * same brick field, the same power-up drops and the same particle burst.
 * Live play uses a time-based seed; posed screenshots pass a fixed one.
 */

/**
 * Build a deterministic random function from an integer seed.
 * @param {number} seed - Any integer; the same seed replays the same stream.
 * @returns {() => number} A function returning a float in [0, 1).
 * The stream is mulberry32: small, fast and good enough for layouts and
 * cosmetic effects. Gameplay randomness never leaks into the dossier.
 */
export function createRng(seed) {
  // Floor non-integer seeds so a float seed still replays deterministically.
  let state = Math.floor(seed) >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick an integer in [min, max] from a seeded stream.
 * @param {() => number} rng - A function from createRng.
 * @param {number} min - Inclusive lower bound.
 * @param {number} max - Inclusive upper bound.
 * @returns {number} The picked integer.
 */
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Pick one element of an array from a seeded stream.
 * @param {() => number} rng - A function from createRng.
 * @param {Array} list - The array to pick from.
 * @returns {*} One element of the list.
 */
export function randomChoice(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
