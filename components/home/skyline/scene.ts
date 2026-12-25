import { PerspectiveCamera, Scene, ShaderMaterial, WebGLRenderer } from "three";
import { filler } from "@/components/account/skyline/filler";
import { createKit, LOOP, setGlow, type Pane } from "@/components/account/skyline/kit";
import { newYork } from "@/components/account/skyline/new-york";
import { around, clear, hasGraphicsCard, heavens, lighting, MOON, sky, TRIAL, TRIAL_SECONDS } from "@/components/account/skyline/scene";
import { createWater } from "@/components/account/skyline/water";

/** What stands in the middle of the picture: Midtown, right of the Brooklyn Bridge. */
const CENTER = 460;
/** Seconds between two lights changing: first while the evening fills up, then for good. */
const FILLING = 0.03;
const SETTLED = 0.11;
/** How bright a light is at the moment it goes on, before it settles at 1. */
const FLARE = 2;
/** Lights that change one after another are at least this far apart. */
const APART = 7;
/** Seconds between two pictures. */
const FRAME = 1 / 40;

const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/**
 * New York at night, from the sign-in pages' skyline, seen from one spot. Only the lights in the windows change: one at
 * a time, anywhere in the city. `onReady` is called once the first picture is there. Throws when the browser has no WebGL. `still` draws one picture and never changes it.
 * The same happens without a graphics card, and the lights stop where they are when the computer cannot keep up.
 */
export function startCity(canvas: HTMLCanvasElement, still: boolean, onReady: () => void) {
  let moving = !still && hasGraphicsCard();
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  scene.background = sky();
  const camera = new PerspectiveCamera(35, 1, 1, 600);
  camera.position.set(0, 11, 130);
  scene.add(...lighting());

  const kit = createKit();
  filler(kit);
  newYork(kit);
  for (const { object, at, offset } of kit.finish()) {
    object.position.x = around(at - CENTER, LOOP) - at + offset;
    scene.add(object);
  }
  // Nothing in the sky behind the headline, where stars look like specks on the letters.
  const { group } = heavens(
    [
      [58, 74, 0.9],
      [140, 94, 1],
    ],
    (x, y) => x > -98 && x < 2 && y > 74 && y < 106,
  );
  scene.add(group);
  const water = createWater(MOON);
  const { uniforms } = water.material as ShaderMaterial;
  uniforms.time.value = 6;
  uniforms.travel.value = CENTER;
  scene.add(water);

  const across = (pane: Pane) => Math.abs(around(pane.x - CENTER, LOOP));
  /** Windows that are in the picture and near enough to notice. */
  let watched: Pane[] = [];
  const fading = new Map<Pane, number>();
  let recent: Pane[] = [];
  let clock = 0;
  let next = 0.6;
  let lit = 0;

  // More lights than on the sign-in pages. When they are going to change, the evening starts half dark.
  for (const pane of kit.panes) {
    const on = pane.lit || (pane.z > -40 && Math.random() < 0.16);
    setGlow(pane, on && (!moving || Math.random() < 0.45) ? 1 : 0);
  }

  function flip(on: boolean) {
    for (let tries = 0; tries < 60; tries++) {
      const pane = any(watched);
      if (!pane || fading.has(pane) || pane.glow > 0.5 === on) continue;
      if (recent.some((other) => Math.hypot(other.x - pane.x, other.y - pane.y) < APART)) continue;
      recent = [...recent.slice(-7), pane];
      // A new light flares for a moment, so it catches the eye.
      if (on) setGlow(pane, FLARE);
      fading.set(pane, on ? 1 : 0);
      lit += on ? 1 : -1;
      return;
    }
  }

  function live(gap: number) {
    clock += gap;
    while (clock > next) {
      const filling = lit < watched.length * 0.3;
      next += filling ? FILLING : SETTLED;
      flip(filling ? Math.random() < 0.9 : Math.random() < 0.5);
    }
    for (const [pane, to] of fading) {
      const step = gap / (pane.glow > 1 ? 1.1 : 0.4);
      setGlow(pane, to > pane.glow ? Math.min(to, pane.glow + step) : Math.max(to, pane.glow - step));
      if (pane.glow === to) fading.delete(pane);
    }
  }

  const draw = () => renderer.render(scene, camera);

  let size = "";
  let compiled = false;
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    if (size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    water.getRenderTarget().setSize(Math.round(width * ratio * 0.6), Math.round(height * ratio * 0.6));
    camera.aspect = width / height;
    // Upright screens look higher, so the city sits below the text.
    const upright = camera.aspect < 0.85;
    camera.fov = upright ? 50 : 35;
    camera.lookAt(0, upright ? 47 : 33, 0);
    camera.updateProjectionMatrix();
    watched = kit.panes.filter((pane) => pane.z > -45 && across(pane) < 52 * camera.aspect);
    lit = watched.filter((pane) => pane.glow > 0.5).length;
    if (compiled) draw();
  }

  let last: number | null = null;
  let frames = 0;
  let spent = 0;
  let waited = 0;
  function tick(now: number) {
    if (last !== null) {
      const gap = (now - last) / 1000;
      frames += 1;
      spent += Math.min(gap, 0.5);
      if (spent > TRIAL_SECONDS) {
        moving = false;
        renderer.setAnimationLoop(null);
        for (const [pane, to] of fading) setGlow(pane, to);
        draw();
        return;
      }
      if (frames === TRIAL) {
        frames = 0;
        spent = 0;
      }
      // A long gap means the tab was hidden: carry on from where it stopped.
      waited += Math.min(gap, 0.1);
    }
    last = now;
    if (waited < FRAME) return;
    live(waited);
    waited = 0;
    draw();
  }

  resize();
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  // Nothing is drawn while the hero is scrolled out of view.
  const views = new IntersectionObserver(([entry]) => {
    last = null;
    renderer.setAnimationLoop(entry.isIntersecting && moving ? tick : null);
  });

  // The graphics card prepares in the background, for the picture and its reflection, so the page is never held up.
  let stopped = false;
  const prepare = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(water.getRenderTarget());
  const reflect = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  void Promise.all([prepare, reflect]).then(() => {
    if (stopped) return;
    compiled = true;
    draw();
    views.observe(canvas);
    onReady();
  });

  return () => {
    stopped = true;
    sizes.disconnect();
    views.disconnect();
    renderer.setAnimationLoop(null);
    clear(scene);
    water.dispose();
    renderer.dispose();
  };
}
