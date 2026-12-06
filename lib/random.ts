// A small seeded randomizer. The same seed always gives the same numbers, so
// the demo is repeatable and every draw can be checked from its draw code.

/** FNV-1a: a short, stable hash of a string. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: numbers in [0, 1) from a 32-bit seed. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random generator for one named purpose, e.g. "circle-1:draw:3". */
export function rng(key: string): () => number {
  return seeded(hash(key));
}

export function pick<T>(items: readonly T[], next: () => number): T {
  return items[Math.floor(next() * items.length)];
}

// Draw codes: the seed, scrambled so the codes of one circle look nothing alike
// (seeds of "circle-1:draw:0", ":1", ":2" are close together). The scramble
// (MurmurHash3's finalizer) can be undone exactly, so a code still gives back
// its seed and nothing else is needed to re-run the draw.

/** Seed -> code number. Every 32-bit number maps to a different one. */
export function scramble(n: number): number {
  let h = n >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Code number -> seed: undoes scramble step by step, in reverse. */
export function unscramble(n: number): number {
  let h = n >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7ed1b41d); // multiplicative inverse of 0xc2b2ae35
  h ^= (h >>> 13) ^ (h >>> 26);
  h = Math.imul(h, 0xa5cb9243); // multiplicative inverse of 0x85ebca6b
  h ^= h >>> 16;
  return h >>> 0;
}
