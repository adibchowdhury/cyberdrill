"use client";

import { AnimatedFigure, COLORS, Cross, INK, Label, Packet, Show, Tag, useTimeline } from "@/components/visuals/anim";

// Linux module 58, lesson 1: two containers are ordinary processes on one host kernel.
// Namespaces give each its own view; cgroup meters cap its CPU and memory.
// Timeline (seconds): 0-4 namespaces, 4-9 memory climbs to the cap, 9-12 the capped process is stopped, 12-15 the neighbour is fine.

type Key = [number, number];

/** A meter whose fill follows [seconds, fraction] keys over the loop. */
function Meter({ x, y, w, label, color, keys, cap }: { x: number; y: number; w: number; label: string; color: string; keys: Key[]; cap?: boolean }) {
  const { loop } = useTimeline();
  const fixed: Key[] = [[0, keys[0][1]], ...keys, [loop, keys[keys.length - 1][1]]];
  const times = fixed.map(([t]) => Math.min(1, t / loop).toFixed(4)).join(";");
  const widths = fixed.map(([, f]) => (f * w).toFixed(1)).join(";");
  return (
    <g>
      <Label x={x} y={y - 6} text={label} size={10.5} weight={500} color={INK.muted} anchor="start" />
      <rect x={x} y={y} width={w} height={9} rx={4.5} fill={INK.page} stroke={INK.boxEdge} />
      <rect x={x} y={y} width={0} height={9} rx={4.5} fill={color} fillOpacity={0.9}>
        <animate attributeName="width" dur={`${loop}s`} repeatCount="indefinite" values={widths} keyTimes={times} />
      </rect>
      {cap ? <rect x={x + w - 1.5} y={y - 3} width={3} height={15} rx={1.5} fill={COLORS.red} /> : null}
    </g>
  );
}

function Proc({ x, y, color, text }: { x: number; y: number; color: string; text: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={11} fill={color} fillOpacity={0.85} />
      <text x={x} y={y + 3.6} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0b0b0e">
        {text}
      </text>
    </g>
  );
}

function Container({ x, y, w, name, color, hog }: { x: number; y: number; w: number; name: string; color: string; hog: boolean }) {
  const mw = w - 40;
  return (
    <g>
      <rect x={x} y={y} width={w} height={150} rx={14} fill={color} fillOpacity={0.07} stroke={color} strokeWidth={1.8} />
      <Label x={x + 14} y={y + 22} text={name} size={12.5} weight={700} color={color} anchor="start" />
      <Proc x={x + 40} y={y + 58} color={color} text="1" />
      {hog ? (
        <Show from={0} to={9.4}>
          <Proc x={x + 80} y={y + 58} color={color} text="7" />
        </Show>
      ) : (
        <Proc x={x + 80} y={y + 58} color={color} text="7" />
      )}
      <Tag x={x + w - 14} y={y + 62} text="PIDs 1, 7" color={color} anchor="end" mono />
      <Meter x={x + 20} y={y + 98} w={mw} label="CPU" color={COLORS.cyan} keys={hog ? [[1, 0.1], [3, 0.7], [4, 0.9]] : [[1, 0.1], [3, 0.4], [10, 0.4]]} cap={hog} />
      <Meter
        x={x + 20}
        y={y + 132}
        w={mw}
        label="Memory"
        color={COLORS.amber}
        keys={hog ? [[2, 0.2], [4, 0.25], [9, 1], [10, 0.2], [13, 0.2]] : [[2, 0.2], [6, 0.35], [13, 0.35]]}
        cap={hog}
      />
    </g>
  );
}

export function ContainerNamespacesCgroups() {
  return (
    <AnimatedFigure
      title="Containers share one kernel"
      description="Two containers run as ordinary processes on one Linux host. Each sees only its own process IDs, thanks to namespaces. Control group meters for CPU and memory rise; one container reaches its memory cap and its process is stopped, while the other container and the shared kernel carry on."
      legend={[
        { color: COLORS.blue, label: "Container A" },
        { color: COLORS.green, label: "Container B" },
        { color: COLORS.violet, label: "System calls to the kernel" },
        { color: COLORS.red, label: "cgroup limit" },
      ]}
      size={{ wide: [740, 400], narrow: [340, 560] }}
      loop={15}
    >
      {(narrow) => {
        const hostW = narrow ? 320 : 700;
        const hostX = narrow ? 10 : 20;
        const cw = narrow ? 280 : 300;
        const ax = narrow ? 30 : 50;
        const ay = narrow ? 60 : 60;
        const bx = narrow ? 30 : 390;
        const by = narrow ? 240 : 60;
        const ky = narrow ? 440 : 290;
        const kx = hostX + 20;
        const kw = hostW - 40;
        const tagX = hostX + hostW / 2;
        const tagY = narrow ? 410 : 260;
        const callsA = [
          { x: ax + 60, y: ay + 150 },
          { x: ax + 60, y: ky },
        ];
        const callsB = [
          { x: bx + 60, y: by + 150 },
          { x: bx + 60, y: ky },
        ];
        return (
          <g>
            <rect x={hostX} y={narrow ? 12 : 12} width={hostW} height={narrow ? 540 : 380} rx={16} fill="none" stroke={INK.line} strokeWidth={1.5} strokeDasharray="6 5" />
            <Label x={hostX + 16} y={36} text="One Linux host" size={12} color={INK.muted} anchor="start" />
            <Container x={ax} y={ay} w={cw} name="Container A" color={COLORS.blue} hog />
            <Container x={bx} y={by} w={cw} name="Container B" color={COLORS.green} hog={false} />
            <rect x={kx} y={ky} width={kw} height={narrow ? 70 : 70} rx={10} fill={COLORS.violet} fillOpacity={0.14} stroke={COLORS.violet} strokeWidth={1.8} />
            <Label x={hostX + hostW / 2} y={ky + 30} text="Shared host kernel" size={13} weight={700} color={COLORS.violet} />
            <Label x={hostX + hostW / 2} y={ky + 50} text="namespaces + cgroups" size={10.5} weight={500} color={INK.muted} mono />
            <Packet points={callsA} from={0.5} to={1.8} color={COLORS.violet} />
            <Packet points={callsB} from={1.2} to={2.5} color={COLORS.violet} />
            <Packet points={callsA} from={5} to={6.3} color={COLORS.violet} />
            <Packet points={callsB} from={6.5} to={7.8} color={COLORS.violet} />
            <Packet points={callsA} from={11} to={12.3} color={COLORS.violet} />
            <Packet points={callsB} from={12} to={13.3} color={COLORS.violet} />
            <Cross x={ax + 80} y={ay + 58} at={9.4} span={1.4} />
            <Show from={0.3} to={4}>
              <Tag x={tagX} y={tagY} text="Namespaces: each sees only its own PIDs" color={COLORS.violet} />
            </Show>
            <Show from={4} to={9.3}>
              <Tag x={tagX} y={tagY} text="cgroups: A's memory climbs to its cap" color={COLORS.amber} />
            </Show>
            <Show from={9.3} to={12}>
              <Tag x={tagX} y={tagY} text="Cap reached: only A's process is stopped" color={COLORS.red} />
            </Show>
            <Show from={12} to={15}>
              <Tag x={tagX} y={tagY} text="B and the kernel carry on" color={COLORS.green} />
            </Show>
          </g>
        );
      }}
    </AnimatedFigure>
  );
}
