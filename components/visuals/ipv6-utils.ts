// Small IPv6 helpers shared by the module 7 diagrams. Handles full and "::" forms only
// (no embedded IPv4, no zone index) and follows RFC 5952 for the shortest output.

export function parseIpv6(input: string): number[] | null {
  const text = input.trim().toLowerCase();
  if (!text || /[^0-9a-f:]/.test(text) || text.includes(":::")) return null;
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const toGroups = (part: string) => (part === "" ? [] : part.split(":"));
  const head = toGroups(halves[0]);
  const tail = halves.length === 2 ? toGroups(halves[1]) : [];
  const all = [...head, ...tail];
  if (all.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  if (halves.length === 1) {
    if (head.length !== 8) return null;
    return head.map((group) => parseInt(group, 16));
  }
  // "::" must stand for at least one group of zeros.
  if (head.length + tail.length > 7) return null;
  const zeros = new Array<number>(8 - head.length - tail.length).fill(0);
  return [...head, ...zeros.map(String), ...tail].map((group) => (typeof group === "number" ? group : parseInt(group, 16)));
}

export const hex4 = (value: number) => value.toString(16).padStart(4, "0");
export const hex = (value: number) => value.toString(16);

// RFC 5952: replace the longest run of two or more zero groups; on a tie, the first run.
export function longestZeroRun(groups: number[]): { start: number; length: number } | null {
  let best: { start: number; length: number } | null = null;
  let i = 0;
  while (i < groups.length) {
    if (groups[i] !== 0) {
      i += 1;
      continue;
    }
    let j = i;
    while (j < groups.length && groups[j] === 0) j += 1;
    const length = j - i;
    if (length >= 2 && (!best || length > best.length)) best = { start: i, length };
    i = j;
  }
  return best;
}

export function shorten(groups: number[]): string {
  const run = longestZeroRun(groups);
  const text = groups.map(hex);
  if (!run) return text.join(":");
  const left = text.slice(0, run.start).join(":");
  const right = text.slice(run.start + run.length).join(":");
  return `${left}::${right}`;
}
