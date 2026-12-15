// Checks every lesson diagram against docs/agents/diagram-standard.md.
// Run with `npm run test:diagrams`. CI runs it on every pull request.
//
// What it checks, from the source code:
// - every {{visual:<id>}} in a lesson is registered, and every registered diagram is used by a lesson
// - each diagram is built on AnimatedFigure or NetworkMap (centered, no card, looping, pauses off screen)
// - no buttons, inputs, click handlers or step state: diagrams play by themselves
// - a phone layout exists and both layouts are a normal size
// - only private, documentation or special IPv4 addresses, and only 2001:db8:: for global IPv6
//
// Layout on screen (overlapping labels, sideways scroll) is checked by e2e/diagrams.spec.ts.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const visualsDir = join(root, "components", "visuals");
const lessonsDir = join(root, "content", "lessons");

const failures: string[] = [];
const fail = (file: string, message: string) => failures.push(`${file}: ${message}`);

// Registry: id -> file.
const registry = readFileSync(join(visualsDir, "registry.ts"), "utf8");
const registered = new Map<string, string>();
for (const match of registry.matchAll(/^\s*"?([a-z0-9-]+)"?:\s*load\(\(\) => import\("\.\/([a-z0-9-]+)"\)/gm)) {
  registered.set(match[1], match[2]);
}
if (registered.size === 0) fail("components/visuals/registry.ts", "no diagrams found; did the registry format change?");

// Lessons: every embed is registered; collect the ids in use.
const used = new Set<string>();
for (const path of readdirSync(lessonsDir)) {
  for (const file of readdirSync(join(lessonsDir, path))) {
    if (!file.endsWith(".md")) continue;
    const text = readFileSync(join(lessonsDir, path, file), "utf8");
    for (const match of text.matchAll(/\{\{visual:([a-z0-9-]+)\}\}/g)) {
      used.add(match[1]);
      if (!registered.has(match[1])) fail(`content/lessons/${path}/${file}`, `embeds {{visual:${match[1]}}}, which is not in the registry`);
    }
  }
}
for (const id of registered.keys()) {
  if (!used.has(id)) fail("components/visuals/registry.ts", `"${id}" is registered but no lesson embeds it`);
}

function ipv4Allowed(address: string) {
  const [a, b, c] = address.split(".").map(Number);
  if (a === 10 || a === 127 || a === 0 || a === 255) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224 && a <= 239) return true;
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  return false;
}

for (const [id, name] of registered) {
  const file = `components/visuals/${name}.tsx`;
  let source: string;
  try {
    source = readFileSync(join(visualsDir, `${name}.tsx`), "utf8");
  } catch {
    fail(file, `missing (registered as "${id}")`);
    continue;
  }

  if (!/<(AnimatedFigure|NetworkMap)\b/.test(source)) {
    fail(file, "must be built on AnimatedFigure (components/visuals/anim.tsx) or NetworkMap (components/visuals/network-map.tsx)");
  }
  if (/<VisualFrame\b/.test(source)) fail(file, "uses VisualFrame directly; use AnimatedFigure or NetworkMap instead");
  for (const [pattern, what] of [
    [/<(button|input|select|textarea|form)\b/, "a form control"],
    [/\bon(Click|Change|Input|Submit|KeyDown)=/, "an event handler"],
    [/\b(useState|useReducer)\b/, "step state"],
    [/\bsetInterval\b/, "a JavaScript timer"],
  ] as const) {
    if (pattern.test(source)) fail(file, `has ${what}; diagrams have no controls and play by themselves on the shared timeline`);
  }

  // Size: size={{ wide: [W, H], narrow: [w, h] }}
  const size = source.match(/size=\{\{\s*wide:\s*\[(\d+),\s*(\d+)\],\s*narrow:\s*\[(\d+),\s*(\d+)\]\s*\}\}/);
  if (!size) {
    fail(file, "needs size={{ wide: [width, height], narrow: [width, height] }}, with a phone layout");
  } else {
    const [wideW, wideH, narrowW] = size.slice(1).map(Number);
    if (wideW > 800 || wideH > 520) fail(file, `desktop layout is ${wideW} x ${wideH}; keep it within 800 x 520 (normal size, never jumbo)`);
    if (narrowW > 360) fail(file, `phone layout is ${narrowW} wide; keep it within 360`);
  }

  if (!/description="[^"]{40,}"/.test(source)) fail(file, "needs a description of at least a sentence for screen readers");

  for (const match of source.matchAll(/(?<![\d.])(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?![\d.])/g)) {
    const parts = match.slice(1).map(Number);
    if (parts.some((part) => part > 255)) continue;
    if (!ipv4Allowed(parts.join("."))) {
      fail(file, `uses ${match[0]}; use private or documentation addresses (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24)`);
    }
  }
  for (const match of source.matchAll(/(?<![0-9a-f:])([23][0-9a-f]{3}):([0-9a-f]{1,4}):/gi)) {
    if (!(match[1].toLowerCase() === "2001" && parseInt(match[2], 16) === 0xdb8)) {
      fail(file, `uses the global IPv6 address ${match[0]}...; use 2001:db8::/32`);
    }
  }
}

if (failures.length > 0) {
  console.error(`Diagram checks failed (${failures.length}). See docs/agents/diagram-standard.md.\n`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`${registered.size} diagrams meet the diagram standard`);
