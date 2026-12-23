import { useId, type ReactNode } from "react";

/**
 * The HackLynx lynx at its desk, for the dashboard banner. The head is the logo's
 * (`public/HackLynx-Logo-Kit/Logos/mascot.svg`) with light and fur added; the body, laptop and props are drawn
 * here. Each learning path has its own pose and its own things floating around the laptop. Motion lives in
 * `dashboard.module.css` and stops for reduced motion.
 */
export type LynxPose = "typing" | "wave" | "hold" | "think";

type Theme = { pose: LynxPose; tilt: number; emblem: (id: Ids) => ReactNode; props: (id: Ids) => ReactNode; held?: (id: Ids) => ReactNode };
type Ids = (name: string) => string;

const HEAD =
  "M329 200 Q316 200 300 204 L256 164 L255 166 L241 233 Q215 283 193 279 Q205 293 229 290 Q207 309 207 337 Q219 319 247 316 Q235 331 237 359 Q249 335 296 338 Q302 355 316 355 H342 Q356 355 362 338 Q409 335 421 359 Q423 331 411 316 Q439 319 451 337 Q451 309 429 290 Q453 293 465 279 Q443 283 417 233 L403 166 L402 164 L358 204 Q342 200 329 200Z";
const TUFT = "M258 168 Q250 148 253 123 Q242 132 248 150 Q242 145 239 136 Q240 157 253 165 L250 190 Q262 178 276 182Z";
const INNER_EAR = "M255 226L264 183L282 210Q266 214 255 226Z";
const EYE = "M267 253L314 280H280Z";
const MUZZLE = "M237 301 Q276 279 310 311 L330 314V355H316 Q302 355 296 338Q277 304 237 301Z";
const NOSE = "M310 311H348L341 326Q329 332 317 326Z";
const MIRROR = "translate(658 0) scale(-1 1)";

function Doc({ x, y, turn, id, delay }: { x: number; y: number; turn: number; id: Ids; delay: number }) {
  return (
    <g data-float style={{ animationDelay: `${delay}s` }}>
      <g transform={`translate(${x} ${y}) rotate(${turn})`}>
        <path d="M4 6H42L60 24V74Q60 80 54 80H4Q-2 80 -2 74V12Q-2 6 4 6Z" fill="#0b3fc4" opacity=".7" transform="translate(4 4)" />
        <path d="M4 4H42L60 22V72Q60 78 54 78H4Q-2 78 -2 72V10Q-2 4 4 4Z" fill={`url(#${id("sheet")})`} stroke="#a9d4ff" strokeWidth="1.6" />
        <path d="M42 4L60 22H46Q42 22 42 18Z" fill="#d6ebff" />
        <path d="M12 34H46M12 46H46M12 58H34" stroke="#e8f4ff" strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  );
}

function Screen({ x, y, turn, delay, children }: { x: number; y: number; turn: number; delay: number; children: ReactNode }) {
  return (
    <g data-float style={{ animationDelay: `${delay}s` }}>
      <g transform={`translate(${x} ${y}) rotate(${turn})`}>
        <rect x="4" y="5" width="116" height="78" rx="9" fill="#0a2f9c" opacity=".75" />
        <rect width="116" height="78" rx="9" fill="#071233" stroke="#8cc4ff" strokeWidth="1.6" />
        <path d="M0 16V9Q0 0 9 0H107Q116 0 116 9V16Z" fill="#23509f" />
        <circle cx="11" cy="8" r="2.6" fill="#ff7b7b" />
        <circle cx="20" cy="8" r="2.6" fill="#ffd166" />
        <circle cx="29" cy="8" r="2.6" fill="#5fe3a1" />
        {children}
      </g>
    </g>
  );
}

function CloudShape({ id }: { id: Ids }) {
  return (
    <>
      <path d="M22 62Q0 62 0 42Q0 24 18 22Q24 0 48 0Q70 0 78 19Q102 17 102 41Q102 62 80 62Z" fill="#0b3fc4" opacity=".6" transform="translate(3 5)" />
      <path d="M22 62Q0 62 0 42Q0 24 18 22Q24 0 48 0Q70 0 78 19Q102 17 102 41Q102 62 80 62Z" fill={`url(#${id("cloud")})`} />
      <path d="M8 38Q9 28 21 28Q27 8 47 7" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".75" />
    </>
  );
}

const shieldEmblem = () => (
  <>
    <path d="M0 -30L25 -21V2Q25 22 0 34Q-25 22 -25 2V-21Z" fill="#eaf3ff" />
    <path d="M0 -21L17 -15V2Q17 15 0 24Q-17 15 -17 2V-15Z" fill="#1557e6" />
    <path d="M0 -21L17 -15V2Q17 15 0 24Z" fill="#0d3fb4" />
  </>
);

const THEMES: Record<string, Theme> = {
  cybersecurity: {
    pose: "typing",
    tilt: -4,
    emblem: shieldEmblem,
    props: (id) => (
      <>
        <Doc x={92} y={22} turn={14} id={id} delay={0} />
        <Doc x={18} y={108} turn={-10} id={id} delay={-2.2} />
        <g data-float style={{ animationDelay: "-1.2s" }}>
          <g transform="translate(176 118) rotate(8)">
            <path d="M12 28V16Q12 0 28 0Q44 0 44 16V28" fill="none" stroke="#c98a12" strokeWidth="9" />
            <path d="M12 28V16Q12 0 28 0Q44 0 44 16V28" fill="none" stroke="#ffd766" strokeWidth="5" />
            <rect x="3" y="28" width="54" height="44" rx="8" fill="#b87408" />
            <rect y="25" width="54" height="44" rx="8" fill={`url(#${id("gold")})`} />
            <path d="M27 36a6 6 0 0 1 3 11l2 10h-10l2 -10a6 6 0 0 1 3 -11Z" fill="#5a3500" />
          </g>
        </g>
      </>
    ),
  },
  "network-engineering": {
    pose: "hold",
    tilt: 5,
    emblem: () => (
      <g stroke="#eaf3ff" strokeWidth="5" fill="#1557e6">
        <path d="M0 -16V2M-22 20V8H22V20" fill="none" />
        <rect x="-10" y="-30" width="20" height="16" rx="3" />
        <rect x="-32" y="16" width="20" height="16" rx="3" />
        <rect x="12" y="16" width="20" height="16" rx="3" />
      </g>
    ),
    props: () => (
      <>
        <g data-float>
          <g transform="translate(20 116) rotate(-7)">
            <path d="M12 0H148L160 18H0Z" fill="#3ee0d0" />
            <rect y="18" width="160" height="44" rx="5" fill="#0c8c93" />
            <rect y="18" width="160" height="5" fill="#7ff5e8" opacity=".6" />
            {[0, 1, 2, 3, 4].map((port) => (
              <g key={port} transform={`translate(${12 + port * 23} 30)`}>
                <rect width="18" height="20" rx="2.5" fill="#04262d" />
                <path d="M4 16V9H7V5H11V9H14V16Z" fill="#e2b33f" />
              </g>
            ))}
            {[0, 1, 2].map((led) => (
              <circle key={led} data-led cx={132 + led * 9} cy="40" r="3" fill="#7dffa8" style={{ animationDelay: `${led * -0.7}s` }} />
            ))}
          </g>
        </g>
        <g data-float style={{ animationDelay: "-2s" }}>
          <g stroke="#9fd2ff" strokeWidth="2.5" fill="none">
            <path d="M58 40L128 22L190 62L112 84Z" opacity=".8" />
            <path d="M128 22L112 84" strokeDasharray="5 6" />
          </g>
          {[[58, 40], [128, 22], [190, 62], [112, 84]].map(([cx, cy]) => (
            <g key={cx}>
              <circle cx={cx} cy={cy} r="12" fill="#2d7bff" stroke="#cfe6ff" strokeWidth="2.5" />
              <circle cx={cx - 3} cy={cy - 4} r="3" fill="#fff" opacity=".8" />
            </g>
          ))}
        </g>
      </>
    ),
    held: () => (
      <g transform="translate(548 176) rotate(12)">
        <path d="M0 26C2 70 40 90 30 150S20 220 60 240" fill="none" stroke="#0a7f88" strokeWidth="10" />
        <path d="M0 26C2 70 40 90 30 150S20 220 60 240" fill="none" stroke="#2fd3c6" strokeWidth="5" />
        <rect x="-15" y="-32" width="30" height="42" rx="4" fill="#e6f3ff" stroke="#8fb6de" strokeWidth="2" />
        <path d="M-9 -32V-20M-3 -32V-20M3 -32V-20M9 -32V-20" stroke="#e2a92c" strokeWidth="3" />
        <rect x="-10" y="8" width="20" height="20" rx="4" fill="#17b3aa" />
      </g>
    ),
  },
  "cloud-administration": {
    pose: "hold",
    tilt: 6,
    emblem: () => <path d="M-20 18Q-34 18 -34 5Q-34 -7 -22 -8Q-18 -23 -2 -23Q13 -23 18 -10Q34 -11 34 4Q34 18 20 18Z" fill="#eaf3ff" />,
    props: (id) => (
      <>
        <g data-float>
          <g transform="translate(64 36)">
            <CloudShape id={id} />
          </g>
          <path d="M92 104V142M116 104V158M140 104V136" stroke="#9fd2ff" strokeWidth="3" strokeDasharray="4 6" />
        </g>
        {[[74, 146], [98, 162], [124, 140]].map(([x, y], index) => (
          <g key={x} data-float style={{ animationDelay: `${index * -1.3}s` }}>
            <g transform={`translate(${x} ${y})`}>
              <path d="M18 0L36 9V29L18 39L0 29V9Z" fill="#1d5df0" />
              <path d="M18 0L36 9L18 18L0 9Z" fill="#9fd0ff" />
              <path d="M18 18V39L0 29V9Z" fill="#4c93ff" />
            </g>
          </g>
        ))}
      </>
    ),
    held: (id) => (
      <g data-float style={{ animationDelay: "-1s" }}>
        <g transform="translate(508 116) scale(.78)">
          <CloudShape id={id} />
        </g>
      </g>
    ),
  },
  "windows-administration": {
    pose: "typing",
    tilt: 4,
    emblem: () => (
      <g fill="#eaf3ff">
        <path d="M-27 -21L-3 -25V-2H-27ZM1 -26L29 -30V-2H1ZM-27 2H-3V25L-27 21ZM1 2H29V30L1 26Z" />
      </g>
    ),
    props: () => (
      <>
        <Screen x={76} y={22} turn={7} delay={0}>
          <rect x="10" y="26" width="28" height="42" rx="3" fill="#1c4fae" />
          <path d="M15 34H33M15 43H30M15 52H33" stroke="#9ccbff" strokeWidth="3" strokeLinecap="round" />
          <path d="M48 62V48M60 62V38M72 62V44M84 62V32M96 62V40" stroke="#5aa8ff" strokeWidth="7" strokeLinecap="round" />
        </Screen>
        <g data-float style={{ animationDelay: "-2s" }}>
          <g transform="translate(26 122) rotate(-8)">
            <path d="M8 0H62L74 9H18Z" fill="#6b83b5" />
            <path d="M62 0L74 9V92L62 84Z" fill="#101a35" />
            <rect y="0" width="64" height="86" rx="5" fill="#1b2847" stroke="#7ba7e8" strokeWidth="1.5" />
            {[0, 1, 2, 3].map((bay) => (
              <g key={bay} transform={`translate(7 ${8 + bay * 19})`}>
                <rect width="50" height="14" rx="2.5" fill="#0a1328" />
                <path d="M5 7H26" stroke="#48618f" strokeWidth="3" strokeDasharray="3 2" />
                <circle data-led cx="36" cy="7" r="2.6" fill="#53b3ff" style={{ animationDelay: `${bay * -0.6}s` }} />
                <circle data-led cx="44" cy="7" r="2.6" fill="#7dffa8" style={{ animationDelay: `${bay * -0.9 - 0.4}s` }} />
              </g>
            ))}
          </g>
        </g>
      </>
    ),
  },
  "linux-administration": {
    pose: "think",
    tilt: -7,
    emblem: () => <path d="M-26 -18L-4 0L-26 18M4 20H28" fill="none" stroke="#eaf3ff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />,
    props: () => (
      <>
        <Screen x={82} y={18} turn={8} delay={0}>
          <path d="M11 30L20 37L11 44" fill="none" stroke="#ffcf5c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M28 38H70M11 54H84M11 65H58" stroke="#a9c8f2" strokeWidth="4" strokeLinecap="round" />
          <rect data-led x="76" y="32" width="8" height="12" fill="#fff" />
        </Screen>
        <Screen x={6} y={122} turn={-9} delay={-2.4}>
          <path d="M12 30H44M12 42H70M12 54H34M12 66H56" stroke="#7dffa8" strokeWidth="4" strokeLinecap="round" />
          <path d="M80 42H98M44 54H84" stroke="#ffcf5c" strokeWidth="4" strokeLinecap="round" />
        </Screen>
      </>
    ),
  },
  welcome: {
    pose: "wave",
    tilt: 6,
    emblem: () => (
      <g transform="scale(.3) translate(-329 -240)">
        <path d={HEAD} fill="#eaf3ff" />
      </g>
    ),
    props: (id) => (
      <>
        <Doc x={128} y={10} turn={12} id={id} delay={0} />
        <Screen x={22} y={114} turn={-8} delay={-2.2}>
          <path d="M11 30L20 37L11 44" fill="none" stroke="#7dc0ff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M28 38H66M11 56H88" stroke="#a9c8f2" strokeWidth="4" strokeLinecap="round" />
        </Screen>
      </>
    ),
  },
};

function Paw({ x, y, turn = 0, up = false, id }: { x: number; y: number; turn?: number; up?: boolean; id: Ids }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      {up ? (
        <>
          <path d="M-25 22Q-31 -2 -25 -13Q-19 -22 -13 -14Q-12 -29 -3 -29Q6 -29 7 -15Q14 -25 21 -15Q29 -3 23 22Z" fill={`url(#${id("paw")})`} stroke="#7fb4ff" strokeWidth="1.5" />
          <ellipse cx="-1" cy="7" rx="11" ry="8.5" fill="#dfeaff" />
          <circle cx="-16" cy="-6" r="4.4" fill="#dfeaff" />
          <circle cx="-2" cy="-14" r="4.6" fill="#dfeaff" />
          <circle cx="13" cy="-7" r="4.4" fill="#dfeaff" />
        </>
      ) : (
        <>
          <path d="M-30 14Q-36 -14 -8 -18Q26 -21 31 0Q34 16 22 17H-22Q-29 18 -30 14Z" fill={`url(#${id("paw")})`} />
          <path d="M-24 -8Q-14 -17 6 -15" fill="none" stroke="#a9ceff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
          <path d="M-13 17V5M3 17V4M18 17V6" stroke="#0a3aa8" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M-22 17l2.6 5 2.6 -5M-7 17l2.6 5 2.6 -5M9 17l2.6 5 2.6 -5" fill="#eaf3ff" />
        </>
      )}
    </g>
  );
}

const SLEEVE: Record<LynxPose, { d: string; cuff: string; paw: { x: number; y: number; turn?: number; up?: boolean } }> = {
  typing: { d: "M478 318Q540 372 466 367", cuff: "M470 367L460 366", paw: { x: 430, y: 364 } },
  wave: { d: "M470 326Q546 350 552 262", cuff: "M552 266L553 252", paw: { x: 554, y: 222, turn: 8, up: true } },
  hold: { d: "M470 326Q544 350 548 264", cuff: "M548 268L549 254", paw: { x: 550, y: 224, turn: 4, up: true } },
  think: { d: "M478 326Q524 386 456 306", cuff: "M462 312L453 302", paw: { x: 432, y: 280, turn: -34, up: false } },
};

export function LynxScene({ theme, className }: { theme: string; className?: string }) {
  const base = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const id: Ids = (name) => `lynx-${base}-${name}`;
  const { pose, tilt, emblem, props, held } = THEMES[theme] ?? THEMES.welcome;
  const arm = SLEEVE[pose];

  return (
    <svg viewBox="10 0 594 410" className={className} aria-hidden="true" data-pose={pose} preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id={id("fur")} x1="0" y1="0" x2=".25" y2="1">
          <stop offset="0" stopColor="#6db0ff" />
          <stop offset=".45" stopColor="#1f74ff" />
          <stop offset="1" stopColor="#0047d6" />
        </linearGradient>
        <linearGradient id={id("white")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#c9dcff" />
        </linearGradient>
        <linearGradient id={id("ear")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fb4ee" />
          <stop offset="1" stopColor="#f3f7ff" />
        </linearGradient>
        <linearGradient id={id("paw")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#62a6ff" />
          <stop offset="1" stopColor="#0f58ea" />
        </linearGradient>
        <linearGradient id={id("hoodie")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2c3a63" />
          <stop offset=".4" stopColor="#131b36" />
          <stop offset="1" stopColor="#080d1f" />
        </linearGradient>
        <linearGradient id={id("lid")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dbe6fa" />
          <stop offset=".5" stopColor="#92a5cb" />
          <stop offset="1" stopColor="#5a6c97" />
        </linearGradient>
        <linearGradient id={id("sheet")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6fb4ff" />
          <stop offset="1" stopColor="#1e63f2" />
        </linearGradient>
        <linearGradient id={id("cloud")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9efff" />
          <stop offset="1" stopColor="#3f97ff" />
        </linearGradient>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe28a" />
          <stop offset="1" stopColor="#eda51f" />
        </linearGradient>
        <radialGradient id={id("glow")}>
          <stop offset="0" stopColor="#7cc0ff" stopOpacity=".75" />
          <stop offset="1" stopColor="#4b9bff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id("face")}>
          <path d={HEAD} />
        </clipPath>
      </defs>

      <ellipse cx="368" cy="250" rx="240" ry="190" fill={`url(#${id("glow")})`} />
      {props(id)}
      <g fill="#dcedff">
        <path data-twinkle d="M236 58l3.5 -11 3.5 11 11 3.5 -11 3.5 -3.5 11 -3.5 -11 -11 -3.5Z" />
        <path data-twinkle style={{ animationDelay: "-1.6s" }} d="M586 92l3 -9 3 9 9 3 -9 3 -3 9 -3 -9 -9 -3Z" />
      </g>

      {/* Hood behind the head, then the body */}
      <path d="M262 262Q262 196 372 196Q482 196 484 262Q484 318 372 318Q262 318 262 262Z" fill="#0a1026" stroke="#3c5da6" strokeWidth="2" />
      <path d="M226 412Q222 296 296 262Q372 232 450 262Q524 296 522 412Z" fill={`url(#${id("hoodie")})`} />
      <path d="M450 262Q524 296 522 412" fill="none" stroke="#4d8dff" strokeWidth="3" opacity=".85" />
      <path d="M288 262Q330 326 373 326Q416 326 458 262Q470 300 373 350Q276 300 288 262Z" fill="#1d2848" />
      <path d="M373 326V412" stroke="#8fa9d8" strokeWidth="4" strokeDasharray="4 3" />
      <path d="M345 318V366M401 318V360" stroke="#e8f0ff" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M345 360V368M401 354V362" stroke="#4d8dff" strokeWidth="6" strokeLinecap="round" />

      {/* The arm behind the laptop */}
      <path d="M266 306Q236 372 330 370" fill="none" stroke="#0c1329" strokeWidth="58" strokeLinecap="round" />
      <path d="M266 306Q236 372 330 370" fill="none" stroke="#1a2446" strokeWidth="48" strokeLinecap="round" />

      {/* Head */}
      <g transform={`rotate(${tilt} 372 236)`}>
        <g data-head>
          <g transform="translate(372 10) scale(.97) translate(-329 -117)">
            {[undefined, MIRROR].map((flip, side) => (
              <g key={side} data-ear={side ? "right" : "left"}>
                <path d={TUFT} transform={flip} fill="#0a1230" stroke="#4f8dff" strokeWidth="1.4" />
              </g>
            ))}
            <path d={HEAD} fill={`url(#${id("fur")})`} stroke="#8cc0ff" strokeWidth="2" strokeLinejoin="round" />
            <g clipPath={`url(#${id("face")})`}>
              {[undefined, MIRROR].map((flip, side) => (
                <g key={side} transform={flip}>
                  <path d="M256 160L300 204L292 214L262 178L247 236L236 236Z" fill="#0a1a55" opacity=".9" />
                  <path d="M229 262Q246 262 258 276Q242 274 226 278Z" fill="#0a2a86" opacity=".75" />
                  <path d="M222 286Q240 282 252 290Q236 292 222 300Z" fill="#0a2a86" opacity=".6" />
                  <path d="M312 203Q311 222 318 238Q302 224 301 206Z" fill="#0a2a86" opacity=".75" />
                </g>
              ))}
              <path d="M326 200H332L330 232H328Z" fill="#0a2a86" opacity=".75" />
              <path d="M207 340Q220 318 250 316Q238 330 238 360L300 340L310 360L190 372Z" fill="#fff" opacity=".18" />
              <path d="M451 340Q438 318 408 316Q420 330 420 360L358 340L348 360L468 372Z" fill="#fff" opacity=".18" />
            </g>
            {[undefined, MIRROR].map((flip, side) => (
              <g key={side} transform={flip}>
                <path d={INNER_EAR} fill={`url(#${id("ear")})`} />
                <path d={MUZZLE} fill={`url(#${id("white")})`} />
                <path d="M262 246L320 279" stroke="#071448" strokeWidth="7" strokeLinecap="round" />
                <g data-eye>
                  <path d={EYE} fill="#fff" />
                  <circle cx="288" cy="272.5" r="7" fill="#0b46c8" clipPath={`url(#${id("eye")})`} />
                  <circle cx="288" cy="273" r="3.4" fill="#030a20" clipPath={`url(#${id("eye")})`} />
                </g>
              </g>
            ))}
            <clipPath id={id("eye")}>
              <path d={EYE} />
            </clipPath>
            <path d={NOSE} fill="#0a1024" />
            <path d="M316 313.5H336" stroke="#6f86bb" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M329 328V336Q318 345 306 338M329 336Q342 346 356 334" fill="none" stroke="#1a2c63" strokeWidth="3" strokeLinecap="round" />
            <path d="M288 322L246 314M290 329L250 332M370 322L412 314M368 329L408 332" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".85" />
          </g>
        </g>
      </g>

      {/* Laptop, seen from behind */}
      <path d="M140 398L318 386L492 378L494 390L320 404L142 410Z" fill="#46567f" />
      <path d="M318 386L492 378L470 366L300 372Z" fill="#c3d1ec" />
      <path d="M96 238Q95 230 103 229L262 214Q270 213 272 221L318 386L140 399Z" fill={`url(#${id("lid")})`} stroke="#eef5ff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M272 221L318 386L326 384L279 220Q276 213 270 215Z" fill="#3b4a72" />
      <g transform="translate(206 308) rotate(-4) skewX(12)">{emblem(id)}</g>

      {/* Front paw and the arm that changes with the pose */}
      <g data-type="a">
        <Paw x={356} y={364} id={id} />
      </g>
      {held?.(id)}
      <g data-type={pose === "typing" ? "b" : undefined} data-arm={pose}>
        <path d={arm.d} fill="none" stroke="#3f7ff0" strokeWidth="58" strokeLinecap="round" />
        <path d={arm.d} fill="none" stroke="#0f1730" strokeWidth="54" strokeLinecap="round" />
        <path d={arm.d} fill="none" stroke="#1a2546" strokeWidth="34" strokeLinecap="round" opacity=".8" />
        <path d={arm.cuff} fill="none" stroke="#2a3a6b" strokeWidth="50" />
        {/* Blends the sleeve into the shoulder, so only the outside of the arm has an edge */}
        <path d="M430 276Q486 282 499 322L480 356L432 350Z" fill="#10182f" />
      </g>
      <g transform="translate(438 330) scale(.12) translate(-329 -240)">
        <path d={HEAD} fill="#3f8cff" />
        <path d={MUZZLE} fill="#fff" />
        <path d={MUZZLE} fill="#fff" transform={MIRROR} />
      </g>
      <g data-type={pose === "typing" ? "b" : undefined} data-arm={pose}>
        <Paw {...arm.paw} id={id} />
      </g>
    </svg>
  );
}
