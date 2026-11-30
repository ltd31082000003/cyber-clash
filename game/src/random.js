// Deterministic Pseudo-Random Number Generator (Mulberry32)
export class PRNG {
  constructor(seed = 1337) {
    this.seed = seed >>> 0;
  }

  // Returns float [0, 1)
  next() {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Float between [min, max)
  range(min, max) {
    return min + this.next() * (max - min);
  }

  // Integer between [min, max] inclusive
  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  // Random item from array
  pick(array) {
    if (!array || array.length === 0) return null;
    return array[this.int(0, array.length - 1)];
  }
}

export const defaultRng = new PRNG(42);
