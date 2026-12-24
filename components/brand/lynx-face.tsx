const HEAD =
  "M329 200 Q316 200 300 204 L256 164 Q240 157 239 136 Q242 145 248 150 Q242 132 253 123 Q250 148 258 166L255 166 L241 233 Q215 283 193 279 Q205 293 229 290 Q207 309 207 337 Q219 319 247 316 Q235 331 237 359 Q249 335 296 338 Q302 355 316 355 H342 Q356 355 362 338 Q409 335 421 359 Q423 331 411 316 Q439 319 451 337 Q451 309 429 290 Q453 293 465 279 Q443 283 417 233 L403 166L400 166 Q408 148 405 123 Q416 132 410 150 Q416 145 419 136 Q418 157 402 164 L358 204 Q342 200 329 200Z";
const INNER_EAR = "M255 226L264 183L282 210Q266 214 255 226Z";
const EYE = "M267 253L314 280H280Z";
const MUZZLE = "M237 301 Q276 279 310 311 L330 314V355H316 Q302 355 296 338Q277 304 237 301Z";
const NOSE = "M310 311H348L341 326H317Z";
const MIRROR = "translate(658 0) scale(-1 1)";

/**
 * The logo's lynx (`public/HackLynx-Logo-Kit/Logos/mascot.svg`, shapes and colors unchanged) as SVG shapes, so the
 * eyes (`data-eye`) can blink. Draw it inside an `<svg>`; the head fills `185 97 288 288`.
 */
export function LynxFace() {
  return (
    <>
      <path d={HEAD} fill="#0057ff" />
      {[undefined, MIRROR].map((flip, side) => (
        <g key={side} transform={flip}>
          <path d={INNER_EAR} fill="#fff" />
          <path d={MUZZLE} fill="#fff" />
          <path data-eye d={EYE} fill="#fff" />
        </g>
      ))}
      <path d={NOSE} fill="#090e1d" />
    </>
  );
}
