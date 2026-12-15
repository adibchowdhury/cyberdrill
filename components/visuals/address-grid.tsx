"use client";

import { INK, Show } from "@/components/visuals/anim";

// 256 addresses of a /24 drawn as a 16 x 16 grid: address n is row n / 16, column n % 16.
// Every aligned subnet of 16 or more addresses is a band of whole rows.

export type GridSpec = { x: number; y: number; cell: number; gap: number };

export const gridSize = ({ cell, gap }: GridSpec) => 16 * cell + 15 * gap;

export function AddressGrid(spec: GridSpec) {
  const { x, y, cell, gap } = spec;
  return (
    <g>
      {Array.from({ length: 256 }, (_, n) => (
        <rect key={n} x={x + (n % 16) * (cell + gap)} y={y + Math.floor(n / 16) * (cell + gap)} width={cell} height={cell} rx={1.5} fill={INK.box} stroke={INK.boxEdge} strokeWidth={0.6} />
      ))}
    </g>
  );
}

/** A coloured block over addresses start .. start + size - 1, shown from `from` to `to`. */
export function GridRange({ spec, start, size, color, from, to, label }: { spec: GridSpec; start: number; size: number; color: string; from: number; to: number; label?: string }) {
  const { x, y, cell, gap } = spec;
  const step = cell + gap;
  const row = Math.floor(start / 16);
  const col = start % 16;
  const rows = Math.max(1, Math.floor(size / 16));
  const width = size >= 16 ? 16 * step - gap : size * step - gap;
  const height = rows * step - gap;
  const left = x + (size >= 16 ? 0 : col * step);
  const top = y + row * step;
  return (
    <Show from={from} to={to}>
      <rect x={left - 1} y={top - 1} width={width + 2} height={height + 2} rx={3} fill={color} fillOpacity={0.55} stroke={color} strokeWidth={1.5} />
      {label && height >= 14 ? (
        <text x={left + width / 2} y={top + height / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0b0b0e">
          {label}
        </text>
      ) : null}
    </Show>
  );
}
