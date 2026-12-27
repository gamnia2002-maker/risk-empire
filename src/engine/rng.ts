// Mulberry32. The uint32 accumulator is the entire stream state, including zero.
export function createRng(seed: number) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) {
    throw new RangeError('Expected a uint32 seed or saved RNG state')
  }

  let state = seed
  return {
    get state() { return state },
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0
      let x = Math.imul(state ^ (state >>> 15), state | 1)
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
      return ((x ^ (x >>> 14)) >>> 0) / 0x1_0000_0000
    },
  }
}

// FNV-1a for independent, reproducible streams.
export function derivedSeed(key: string) {
  let hash = 2166136261
  for (const ch of key) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619)
  return hash >>> 0
}
