/**
 * Stable shuffle for answer options. Authors tend to put the correct option first, so the lab shows
 * options in an order seeded by the part and the learner. The same seed always gives the same order,
 * so it does not change between renders or reloads. Answers are still checked by option id.
 */

function hash(text: string): number {
  // FNV-1a, 32 bit.
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value >>> 0;
}

function random(seed: number): () => number {
  // mulberry32
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleOptions<T extends { id: string }>(options: readonly T[], seed: string): T[] {
  const result = [...options];
  const next = random(hash(seed));
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}
