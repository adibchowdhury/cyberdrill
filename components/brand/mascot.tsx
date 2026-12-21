"use client";

import { useId } from "react";

/**
 * The HackLynx lynx, drawn from the logo kit's mascot (`public/HackLynx-Logo-Kit/Logos/mascot.svg`) with its
 * face cut out by a mask, so the eyes and ear tufts can move. Animations live in `app/globals.css` under
 * "Mascot" and stop for anyone who asks their device for reduced motion.
 *
 * Moods:
 * - `idle`: a slow bob and an occasional blink.
 * - `wave`: tilts its head in greeting once, then idles.
 * - `celebrate`: pounces with a few sparks once, then idles.
 * - `puzzled`: head tilted, slow blinks, a question mark that comes and goes.
 */
export type MascotMood = "idle" | "wave" | "celebrate" | "puzzled";

const HEAD =
  "M329 200 Q316 200 300 204 L256 164 Q240 157 239 136 Q242 145 248 150 Q242 132 253 123 Q250 148 258 166L255 166 L241 233 Q215 283 193 279 Q205 293 229 290 Q207 309 207 337 Q219 319 247 316 Q235 331 237 359 Q249 335 296 338 Q302 355 316 355 H342 Q356 355 362 338 Q409 335 421 359 Q423 331 411 316 Q439 319 451 337 Q451 309 429 290 Q453 293 465 279 Q443 283 417 233 L403 166L400 166 Q408 148 405 123 Q416 132 410 150 Q416 145 419 136 Q418 157 402 164 L358 204 Q342 200 329 200Z";
const NOSE = "M310 311H348L341 326H317Z";
const INNER_EARS = "M255 226L264 183L282 210Q266 214 255 226Z M403 226L394 183L376 210Q392 214 403 226Z";
const EYES = "M267 253L314 280H280Z M391 253L344 280H378Z";
const CHEEKS = "M237 301 Q276 279 306 323 Q270 301 237 301Z M421 301 Q382 279 352 323 Q388 301 421 301Z";

export function Mascot({
  mood = "idle",
  size = 64,
  label,
  interactive = false,
  className = "",
}: {
  mood?: MascotMood;
  /** Width and height in pixels. */
  size?: number;
  /** Text for screen readers. Leave out when the lynx is decoration (most places). */
  label?: string;
  /** Tilts its head when hovered or focused within its parent link or button. */
  interactive?: boolean;
  className?: string;
}) {
  const maskId = `mascot-face-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  return (
    <span
      className={`mascot mascot-${mood} ${interactive ? "mascot-interactive" : ""} inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="185 97 288 288" width={size} height={size} className="overflow-visible">
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="150" y="60" width="360" height="360">
            <rect x="150" y="60" width="360" height="360" fill="#fff" />
            <path d={NOSE} fill="#000" />
            <path d={CHEEKS} fill="#000" />
            <path className="mascot-ears" d={INNER_EARS} fill="#000" />
            <path className="mascot-eyes" d={EYES} fill="#000" />
          </mask>
        </defs>
        <g className="mascot-body">
          <path d={HEAD} fill="#0057FF" mask={`url(#${maskId})`} />
        </g>
        {mood === "celebrate" ? (
          <g className="mascot-sparks" fill="#60a5fa">
            <path d="M200 160l6 -14 6 14 -6 14Z" />
            <path d="M452 150l5 -12 5 12 -5 12Z" />
            <path d="M470 230l4 -9 4 9 -4 9Z" />
          </g>
        ) : null}
        {mood === "puzzled" ? (
          <text className="mascot-question" x="440" y="150" fill="#60a5fa" fontSize="64" fontWeight="700" fontFamily="system-ui, sans-serif">
            ?
          </text>
        ) : null}
      </svg>
    </span>
  );
}
