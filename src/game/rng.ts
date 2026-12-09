/** Seeded RNG (mulberry32). The state lives in the save so catch-up is replayable. */
export interface Rng {
  next(): number
  int(min: number, max: number): number
  chance(p: number): boolean
  state(): number
}

export function makeRng(seed: number): Rng {
  let s = seed >>> 0
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (p) => next() < p,
    state: () => s,
  }
}

export function randomSeed(): number {
  return (Math.random() * 2 ** 32) >>> 0
}
