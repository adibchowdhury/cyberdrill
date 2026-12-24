import type { PathIllustration } from "@/lib/path/paths";

/** Small shaded icons for the dashboard. Gradient ids are fixed because each icon looks the same everywhere it is drawn. */

function Shield() {
  return (
    <>
      <defs>
        <linearGradient id="di-shield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b9a4ff" />
          <stop offset="1" stopColor="#5a34e0" />
        </linearGradient>
      </defs>
      <path d="M32 3L55 11V24Q55 41 32 50Q9 41 9 24V11Z" fill="#33169c" />
      <path d="M32 1L55 9V22Q55 39 32 48Q9 39 9 22V9Z" fill="url(#di-shield)" />
      <path d="M32 8L48 13.5V23Q48 34 32 41Q16 34 16 23V13.5Z" fill="#4a26c9" />
      <path d="M32 8L48 13.5V23Q48 34 32 41Z" fill="#3a1bab" />
      <path d="M32 16a5 5 0 0 1 2.6 9.3L36.4 33H27.6L29.4 25.3A5 5 0 0 1 32 16Z" fill="#efe9ff" />
    </>
  );
}

function Switch() {
  return (
    <>
      <defs>
        <linearGradient id="di-switch" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5ff0e0" />
          <stop offset="1" stopColor="#149aa0" />
        </linearGradient>
      </defs>
      <path d="M10 13H52L62 23H2Z" fill="url(#di-switch)" />
      <path d="M2 23H62V38Q62 41 59 41H5Q2 41 2 38Z" fill="#0b6f78" />
      <path d="M2 23H62V25H2Z" fill="#8ffaee" opacity=".7" />
      {[0, 1, 2, 3].map((port) => (
        <g key={port} transform={`translate(${6 + port * 11} 28)`}>
          <rect width="9" height="9" rx="1.4" fill="#032127" />
          <path d="M2 7V4H3.4V2.4H5.6V4H7V7Z" fill="#ffc94d" />
        </g>
      ))}
      <circle data-led cx="53" cy="32.5" r="1.8" fill="#7dffa8" />
      <circle data-led cx="58" cy="32.5" r="1.8" fill="#7dffa8" style={{ animationDelay: "-0.8s" }} />
    </>
  );
}

function CloudIcon() {
  return (
    <>
      <defs>
        <linearGradient id="di-cloud" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe5ff" />
          <stop offset="1" stopColor="#2b7dfa" />
        </linearGradient>
      </defs>
      <path d="M16 45Q3 45 3 33.5Q3 23 13.5 22Q17 8 31 8Q43 8 47 19Q61 18.5 61 32Q61 45 48 45Z" fill="#1247b8" />
      <path d="M16 42Q3 42 3 30.5Q3 20 13.5 19Q17 5 31 5Q43 5 47 16Q61 15.5 61 29Q61 42 48 42Z" fill="url(#di-cloud)" />
      <path d="M9 27Q10 22 17 22Q20 10 30 9.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".8" />
    </>
  );
}

function Panes() {
  return (
    <>
      <defs>
        <linearGradient id="di-panes" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fdcff" />
          <stop offset="1" stopColor="#1268f3" />
        </linearGradient>
      </defs>
      <path d="M12 10L30 7V25H12ZM33 6.5L55 3V25H33ZM12 28H30V46L12 43ZM33 28H55V50L33 46.5Z" fill="#0b46b4" transform="translate(1.5 1.5)" />
      <path d="M12 10L30 7V25H12ZM33 6.5L55 3V25H33ZM12 28H30V46L12 43ZM33 28H55V50L33 46.5Z" fill="url(#di-panes)" />
    </>
  );
}

function Terminal() {
  return (
    <>
      <defs>
        <linearGradient id="di-terminal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#d98e14" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="52" height="42" rx="8" fill="#8a5605" />
      <rect x="5" y="4" width="52" height="42" rx="8" fill="url(#di-terminal)" />
      <rect x="9" y="8" width="44" height="34" rx="5" fill="#131a2c" />
      <path d="M17 17L25 24.5L17 32" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path data-led d="M29 33H41" stroke="#ffd766" strokeWidth="3.6" strokeLinecap="round" />
    </>
  );
}

const pathIcons = { cybersecurity: Shield, network: Switch, cloud: CloudIcon, windows: Panes, linux: Terminal } satisfies Record<PathIllustration, () => React.ReactNode>;

export function PathArt({ name, className }: { name: PathIllustration; className?: string }) {
  const Icon = pathIcons[name];
  return (
    <svg viewBox="0 0 64 52" className={className} aria-hidden="true">
      <Icon />
    </svg>
  );
}

export function DoneArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="21.5" r="17" fill="#0a5c33" />
      <circle cx="20" cy="19" r="17" fill="#1fa864" />
      <path d="M12.5 19.5L18 25L28 14" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CubeArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M20 2L36 11L20 20L4 11Z" fill="#8fc8ff" />
      <path d="M4 11L20 20V38L4 29Z" fill="#3d8bff" />
      <path d="M36 11L20 20V38L36 29Z" fill="#1656d6" />
    </svg>
  );
}

export function FlameArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 40" className={className} aria-hidden="true">
      <path d="M17 1Q19 9 25 15Q31 21 31 27Q31 39 16 39Q1 39 1 27Q1 19 7 13Q8 18 11 19Q10 9 17 1Z" fill="#ff7a1a" />
      <path d="M17 17Q18 22 21 25Q24 28 24 31Q24 38 16 38Q8 38 8 31Q8 26 12 23Q13 26 15 26Q14 21 17 17Z" fill="#ffd045" />
    </svg>
  );
}
