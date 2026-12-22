/** VLAN lists as the switch prints and accepts them: `10,20,99`, `1-9,11-4094`. */

export const MAX_VLAN = 4094;

/** `10,20-22` to the sorted ids, or null when the text is not a list of VLANs from 1 to 4094. */
export function parseVlanList(text: string): number[] | null {
  if (!/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(text)) return null;
  const ids = new Set<number>();
  for (const part of text.split(",")) {
    const [from, to] = part.split("-").map(Number);
    const last = to ?? from;
    if (from < 1 || last > MAX_VLAN || last < from) return null;
    for (let id = from; id <= last; id += 1) ids.add(id);
  }
  return [...ids].sort((a, b) => a - b);
}

/** Sorted ids to the compact text a switch prints, with ranges for runs. `none` for an empty list. */
export function formatVlanList(ids: number[]): string {
  if (ids.length === 0) return "none";
  const parts: string[] = [];
  let start = ids[0];
  let prev = ids[0];
  for (const id of ids.slice(1).concat(Infinity)) {
    if (id === prev + 1) {
      prev = id;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    start = id;
    prev = id;
  }
  return parts.join(",");
}

export const ALL_VLANS: number[] = Array.from({ length: MAX_VLAN }, (_, index) => index + 1);
