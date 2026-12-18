"use client";

import { AnimatedFigure, COLORS, Cross, INK, Label, Show, Tag, useTimeline } from "@/components/visuals/anim";

// Linux module 71, lesson 1: RAM fills with cache, programs reclaim it, then the OOM killer removes the largest process.
// Values are in units of a 640-wide bar. Rows are [seconds, small processes, largest process, cache]; the kernel is a fixed 40.
const KEYS: [number, number, number, number][] = [
  [0, 120, 100, 0],
  [3, 120, 100, 300],
  [7, 190, 220, 150],
  [9.5, 200, 400, 0],
  [10.5, 200, 400, 0],
  [11.5, 200, 0, 0],
  [15, 200, 0, 90],
];
const KERNEL = 40;

function Animate({ attr, values, loop }: { attr: "x" | "width"; values: number[]; loop: number }) {
  const times = KEYS.map(([t]) => Math.min(1, t / loop).toFixed(4));
  return <animate attributeName={attr} dur={`${loop}s`} repeatCount="indefinite" values={values.map((v) => v.toFixed(1)).join(";")} keyTimes={times.join(";")} />;
}

function Segment({ part, y, h, scale, left, color }: { part: "small" | "big" | "cache"; y: number; h: number; scale: number; left: number; color: string }) {
  const { loop } = useTimeline();
  const widths = KEYS.map(([, small, big, cache]) => (part === "small" ? small : part === "big" ? big : cache));
  const starts = KEYS.map(([, small, big]) => KERNEL + (part === "small" ? 0 : part === "big" ? small : small + big));
  return (
    <rect x={left + starts[0] * scale} y={y} width={widths[0] * scale} height={h} fill={color} fillOpacity={0.8}>
      <Animate attr="x" values={starts.map((s) => left + s * scale)} loop={loop} />
      <Animate attr="width" values={widths.map((w) => w * scale)} loop={loop} />
    </rect>
  );
}

export function MemoryCacheOom() {
  return (
    <AnimatedFigure
      title="Cache is reclaimed before the OOM killer acts"
      description="A bar shows RAM. Spare memory fills with page cache. As programs ask for more, the cache shrinks to make room. When nothing is left to reclaim, the OOM killer picks the largest process and ends it, and its memory becomes free again."
      legend={[
        { color: COLORS.blue, label: "Page cache (reclaimable)" },
        { color: COLORS.amber, label: "Small processes" },
        { color: COLORS.orange, label: "Largest process" },
        { color: INK.faint, label: "Kernel" },
      ]}
      size={{ wide: [740, 230], narrow: [340, 250] }}
      loop={15}
    >
      {(narrow) => {
        const left = narrow ? 20 : 50;
        const scale = narrow ? 300 / 640 : 640 / 640;
        const y = narrow ? 120 : 100;
        const h = 50;
        const cx = left + 320 * scale;
        return (
          <g>
            <rect x={left - 2} y={y - 2} width={640 * scale + 4} height={h + 4} rx={6} fill={INK.box} stroke={INK.boxEdge} strokeWidth={1.5} />
            <rect x={left} y={y} width={KERNEL * scale} height={h} fill={INK.faint} fillOpacity={0.8} />
            <Segment part="small" y={y} h={h} scale={scale} left={left} color={COLORS.amber} />
            <Segment part="big" y={y} h={h} scale={scale} left={left} color={COLORS.orange} />
            <Segment part="cache" y={y} h={h} scale={scale} left={left} color={COLORS.blue} />
            <Cross x={left + (KERNEL + 200 + 200) * scale} y={y + h / 2} at={10.8} span={1} />
            <Label x={left} y={y - 12} text="RAM" anchor="start" color={INK.muted} />
            <Show from={0.3} to={3.2}>
              <Tag x={cx} y={y + h + 32} text="Spare RAM fills with cache" color={COLORS.blue} />
            </Show>
            <Show from={3.5} to={9.2}>
              <Tag x={cx} y={y + h + 32} text="Programs grow, cache shrinks" color={COLORS.amber} />
            </Show>
            <Show from={9.5} to={10.8}>
              <Tag x={cx} y={y + h + 32} text="Nothing left to reclaim" color={COLORS.red} />
            </Show>
            <Show from={10.8} to={13}>
              <Tag x={cx} y={y + h + 32} text="OOM killer ends the largest" color={COLORS.red} />
            </Show>
            <Show from={13} to={15}>
              <Tag x={cx} y={y + h + 32} text="Memory is free again" color={COLORS.green} />
            </Show>
          </g>
        );
      }}
    </AnimatedFigure>
  );
}
