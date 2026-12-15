// Shared helpers for the IPv4 addressing diagrams (Network module 5).

export function parseIPv4(text: string): number | null {
  const parts = text.trim().split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value;
}

export function formatIPv4(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join(".");
}

export function maskFromPrefix(prefix: number): number {
  if (prefix <= 0) return 0;
  if (prefix >= 32) return 0xffffffff;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

/** 32 characters of "0" and "1". */
export function toBits(value: number): string {
  return (value >>> 0).toString(2).padStart(32, "0");
}

export function octetBits(octet: number): string {
  return octet.toString(2).padStart(8, "0");
}

export function networkOf(address: number, prefix: number): number {
  return (address & maskFromPrefix(prefix)) >>> 0;
}

export function broadcastOf(address: number, prefix: number): number {
  return (networkOf(address, prefix) | (~maskFromPrefix(prefix) >>> 0)) >>> 0;
}

export function inRange(address: number, base: number, prefix: number): boolean {
  return networkOf(address, prefix) === networkOf(base, prefix);
}
