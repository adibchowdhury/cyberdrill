import { Cloud, Database, Laptop, Router, Server, ShieldCheck, type LucideIcon } from "lucide-react";

type Device = { icon: LucideIcon; x: number; y: number; cable: string; seconds: number; delay: number; reply?: boolean };

// Every cable ends behind the terminal window, which is drawn on top.
const DEVICES: Device[] = [
  { icon: Laptop, x: 330, y: 90, cable: "M330 90H430V180H720", seconds: 5, delay: 0 },
  { icon: Router, x: 260, y: 270, cable: "M260 270H720", seconds: 4.5, delay: -2.4, reply: true },
  { icon: Server, x: 350, y: 440, cable: "M350 440H440V360H720", seconds: 6, delay: -3.6 },
  { icon: Cloud, x: 1110, y: 90, cable: "M1110 90H1010V180H720", seconds: 5.5, delay: -1.5, reply: true },
  { icon: ShieldCheck, x: 1180, y: 270, cable: "M1180 270H720", seconds: 5, delay: -4 },
  { icon: Database, x: 1090, y: 440, cable: "M1090 440H1000V360H720", seconds: 4.5, delay: -0.8, reply: true },
];

/** Decoration behind the terminal window on wide screens: devices trading packets with it. Motion is in `globals.css`. */
export function TerminalNetwork() {
  return (
    <svg
      viewBox="0 0 1440 540"
      className="pointer-events-none absolute top-1/2 left-1/2 hidden h-[540px] w-[1440px] max-w-none -translate-x-1/2 -translate-y-1/2 lg:block"
      aria-hidden="true"
    >
      {DEVICES.map(({ icon: Icon, x, y, cable, seconds, delay, reply }) => (
        <g key={cable}>
          <path d={cable} fill="none" stroke="#26334a" strokeWidth="2" strokeLinejoin="round" />
          <circle
            className={`terminal-packet ${reply ? "fill-success" : "fill-accent"}`}
            r="4"
            style={{ offsetPath: `path("${cable}")`, animationDuration: `${seconds}s`, animationDelay: `${delay}s`, animationDirection: reply ? "reverse" : undefined }}
          />
          <rect x={x - 26} y={y - 26} width="52" height="52" rx="12" fill="#111827" stroke="#33425c" strokeWidth="1.5" />
          <Icon x={x - 12} y={y - 12} width={24} height={24} strokeWidth={1.5} className="text-muted" />
        </g>
      ))}
    </svg>
  );
}
