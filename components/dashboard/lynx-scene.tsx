import { useId, type ReactNode } from "react";

/**
 * The HackLynx lynx for the dashboard banner: the logo's own face
 * (`public/HackLynx-Logo-Kit/Logos/mascot.svg`, shapes and colors unchanged), hooded, watching from the dark
 * behind the thing the learner is studying. Each learning path has its own cover and its own head position.
 * Motion lives in `dashboard.module.css` and stops for reduced motion.
 */
const HEAD =
  "M329 200 Q316 200 300 204 L256 164 Q240 157 239 136 Q242 145 248 150 Q242 132 253 123 Q250 148 258 166L255 166 L241 233 Q215 283 193 279 Q205 293 229 290 Q207 309 207 337 Q219 319 247 316 Q235 331 237 359 Q249 335 296 338 Q302 355 316 355 H342 Q356 355 362 338 Q409 335 421 359 Q423 331 411 316 Q439 319 451 337 Q451 309 429 290 Q453 293 465 279 Q443 283 417 233 L403 166L400 166 Q408 148 405 123 Q416 132 410 150 Q416 145 419 136 Q418 157 402 164 L358 204 Q342 200 329 200Z";
const INNER_EAR = "M255 226L264 183L282 210Q266 214 255 226Z";
const EYE = "M267 253L314 280H280Z";
const MUZZLE = "M237 301 Q276 279 310 311 L330 314V355H316 Q302 355 296 338Q277 304 237 301Z";
const NOSE = "M310 311H348L341 326H317Z";
const MIRROR = "translate(658 0) scale(-1 1)";

const EDGE = "#2f6fff";
const DARK = "#02040c";

type Id = (name: string) => string;
type Scene = {
  /** How the lynx holds itself: how far it has come out of hiding, and which way it leans. */
  x: number;
  y: number;
  tilt: number;
  cover: (id: Id) => ReactNode;
};

const SCENES: Record<string, Scene> = {
  // Low behind an open laptop, lit by its screen
  cybersecurity: {
    x: 0,
    y: 8,
    tilt: 0,
    cover: (id) => (
      <>
        <ellipse cx="360" cy="296" rx="190" ry="34" fill={`url(#${id("glow")})`} />
        <path d="M206 290H514Q524 290 526 300L544 398H176L194 300Q196 290 206 290Z" fill={`url(#${id("panel")})`} stroke={EDGE} strokeWidth="2" />
        <path d="M206 290H514" stroke="#b9d3ff" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M150 398H570L560 412H160Z" fill="#0d1838" stroke={EDGE} strokeWidth="1.5" />
        <path d="M360 314L387 324V347Q387 368 360 380Q333 368 333 347V324Z" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
        <path d="M360 326V367Q345 359 345 346V332Z" fill="#0057ff" />
      </>
    ),
  },
  // Leaning out over a rack switch
  "network-engineering": {
    x: -26,
    y: 14,
    tilt: -5,
    cover: (id) => (
      <>
        <path d="M172 412Q160 384 188 366M262 412Q268 390 252 366M472 412Q470 388 488 366" fill="none" stroke={EDGE} strokeWidth="5" />
        <path d="M150 292H570L588 312H132Z" fill="#101d44" stroke={EDGE} strokeWidth="1.5" />
        <rect x="132" y="312" width="456" height="66" rx="4" fill={`url(#${id("panel")})`} stroke={EDGE} strokeWidth="2" />
        {Array.from({ length: 12 }, (_, port) => (
          <g key={port} transform={`translate(${152 + port * 29 + (port > 5 ? 12 : 0)} 332)`}>
            <path d="M0 28V8H6V2H16V8H22V28Z" fill="#02050f" stroke="#3b62bd" strokeWidth="1.5" />
            <circle data-led cx="11" cy="-8" r="2.8" fill={port % 4 === 2 ? "#fff" : "#4d8dff"} style={{ animationDelay: `${port * -0.53}s` }} />
          </g>
        ))}
        <path d="M530 334H568M530 345H568M530 356H554" stroke="#3b62bd" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  // Out from behind a server
  "windows-administration": {
    x: 18,
    y: 12,
    tilt: 5,
    cover: (id) => (
      <>
        {[290, 352].map((y, unit) => (
          <g key={y} transform={`translate(0 ${y})`}>
            <rect x="140" width="440" height="58" rx="4" fill={`url(#${id("panel")})`} stroke={EDGE} strokeWidth="2" />
            {[0, 1, 2, 3, 4].map((bay) => (
              <g key={bay} transform={`translate(${216 + bay * 58} 11)`}>
                <rect width="50" height="36" rx="3" fill="#02050f" stroke="#2b4a99" strokeWidth="1.5" />
                <path d="M8 11H32M8 18H32M8 25H32" stroke="#2b4a99" strokeWidth="2.5" />
                <circle data-led cx="41" cy="27" r="2.8" fill={bay === 3 ? "#fff" : "#4d8dff"} style={{ animationDelay: `${bay * -0.7 - unit * 0.4}s` }} />
              </g>
            ))}
            {unit === 0 ? (
              <path d="M160 18L175 16V28H160ZM178 15.5L196 13V28H178ZM160 31H175V43L160 41ZM178 31H196V46L178 43.5Z" fill="#fff" />
            ) : (
              <circle cx="178" cy="29" r="9" fill="none" stroke="#4d8dff" strokeWidth="3" />
            )}
            <path d="M524 18H560M524 29H560M524 40H560" stroke="#2b4a99" strokeWidth="3" strokeLinecap="round" />
          </g>
        ))}
      </>
    ),
  },
  // Close up, over a terminal
  "linux-administration": {
    x: 0,
    y: 18,
    tilt: 7,
    cover: (id) => (
      <>
        <path d="M158 412V304Q158 292 170 292H550Q562 292 562 304V412Z" fill={`url(#${id("panel")})`} stroke={EDGE} strokeWidth="2" />
        <path d="M158 314H562" stroke={EDGE} strokeWidth="1.5" />
        <path d="M172 303H182M190 303H200M208 303H218" stroke="#4d8dff" strokeWidth="5" strokeLinecap="round" />
        <path d="M184 336L204 351L184 366" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <rect data-led x="220" y="336" width="17" height="31" fill="#0057ff" />
        <path d="M318 338H420M436 338H492M318 354H372M388 354H516M318 370H450" stroke="#2b4a99" strokeWidth="5" strokeLinecap="round" />
        <path d="M184 392H300M318 392H392" stroke="#2b4a99" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
  },
  // Surfacing through cloud
  "cloud-administration": {
    x: 6,
    y: 16,
    tilt: -3,
    cover: (id) => (
      <>
        <path
          data-drift
          d="M96 412Q92 352 146 350Q158 306 208 314Q236 276 286 298Q330 280 366 308Q412 278 456 306Q508 300 520 344Q584 340 590 412Z"
          fill="#0b2a80"
        />
        <path d="M70 412Q76 372 124 376Q144 334 196 348Q232 316 278 346Q320 326 352 352Q400 322 440 350Q492 336 508 376Q590 366 604 412Z" fill={`url(#${id("panel")})`} stroke={EDGE} strokeWidth="2" />
        <path d="M150 392Q170 372 200 380M300 378Q324 362 350 378M430 382Q454 366 480 384" fill="none" stroke="#3b62bd" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  // Nothing in front: the whole hooded figure
  welcome: { x: 0, y: 30, tilt: 0, cover: () => null },
};

export function LynxScene({ theme, className }: { theme: string; className?: string }) {
  const base = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const id: Id = (name) => `lynx-${base}-${name}`;
  const name = theme in SCENES ? theme : "welcome";
  const { x, y, tilt, cover } = SCENES[name];

  return (
    <svg viewBox="60 0 550 410" className={className} aria-hidden="true" data-pose={name} preserveAspectRatio="xMidYMax meet">
      <defs>
        <radialGradient id={id("moon")} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#1650de" />
          <stop offset=".6" stopColor="#0f3aa6" stopOpacity=".75" />
          <stop offset="1" stopColor="#0a1f63" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id("glow")}>
          <stop offset="0" stopColor="#5c9bff" stopOpacity=".9" />
          <stop offset="1" stopColor="#0057ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("panel")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#101c42" />
          <stop offset="1" stopColor="#060b1c" />
        </linearGradient>
        <linearGradient id={id("cloth")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14245a" />
          <stop offset=".6" stopColor="#0a1330" />
          <stop offset="1" stopColor="#060b1c" />
        </linearGradient>
        <linearGradient id={id("rim")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d8dff" />
          <stop offset="1" stopColor="#0057ff" stopOpacity=".15" />
        </linearGradient>
        <filter id={id("blur")} x="-60%" y="-120%" width="220%" height="340%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      <circle cx="360" cy="206" r="204" fill={`url(#${id("moon")})`} />

      <g data-lurk>
        <g transform={`translate(${360 + x} ${y})`}>
          {/* Cloak and hood */}
          <path d="M-262 420Q-250 318 -178 278Q-194 92 0 26Q194 92 178 278Q250 318 262 420Z" fill={`url(#${id("cloth")})`} stroke={`url(#${id("rim")})`} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M0 58Q-156 104 -146 268Q-112 330 0 372Q112 330 146 268Q156 104 0 58Z" fill={DARK} />
          <path d="M-178 278Q-128 352 0 392Q128 352 178 278M0 392V420" fill="none" stroke="#24459c" strokeWidth="2.5" />

          <g transform={`rotate(${tilt} 0 190) scale(1.1) translate(-329 -119)`}>
            <path d={HEAD} fill="#0057ff" />
            {[undefined, MIRROR].map((flip, side) => (
              <g key={side} transform={flip}>
                <path d={INNER_EAR} fill="#fff" />
                <path d={MUZZLE} fill="#fff" />
                <path data-glow d={EYE} fill="#9cc6ff" filter={`url(#${id("blur")})`} />
                <path data-eye d={EYE} fill="#fff" />
              </g>
            ))}
            <path d={NOSE} fill="#090e1d" />
          </g>
        </g>
      </g>

      {cover(id)}
    </svg>
  );
}
