import {
  CanvasTexture,
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { chicago } from "./chicago";
import { dallas } from "./dallas";
import { filler } from "./filler";
import { createKit, LOOP } from "./kit";
import { newYork } from "./new-york";
import { createWater } from "./water";

/** Scene units a second. The whole trip takes about three and a half minutes. */
const SPEED = 2.6;
/** Where a visit can begin: just before downtown in each city. */
const STARTS = [46, 232, 392];
export const MOON = new Vector3(74, 84, -125);

/** The night sky, from the top of the picture down to the skyline. */
export function sky(colors = ["#111c34", "#2f4877", "#6582b4"]) {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 512);
    [0, 0.42, 0.72].forEach((stop, index) => gradient.addColorStop(stop, colors[index]));
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 512);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const CLOUDS = [
  [-92, 86, 1.15],
  [-20, 100, 0.7],
  [58, 74, 0.9],
  [140, 94, 1],
];

/** The moon and stars, which stay still, and the clouds, which hardly move. No star is placed where `empty` says so. */
export function heavens(places = CLOUDS, empty: (x: number, y: number) => boolean = () => false) {
  const group = new Group();
  const moon = new Mesh(new CircleGeometry(6.5, 64), new MeshBasicMaterial({ color: "#dce8fb", fog: false }));
  moon.position.copy(MOON);
  const star = new CircleGeometry(0.5, 10);
  const starlight = new MeshBasicMaterial({ color: "#c9d9f5", fog: false });
  const { between } = createKit();
  for (let i = 0; i < 80; i++) {
    const mesh = new Mesh(star, starlight);
    mesh.position.set(between(-150, 150), between(56, 112), -130);
    mesh.scale.setScalar(between(0.25, 0.55));
    if (empty(mesh.position.x, mesh.position.y)) continue;
    group.add(mesh);
  }
  const clouds = places.map(([x, y, size]) => {
    const shape = new Shape();
    shape.moveTo(-15, 0);
    shape.quadraticCurveTo(-9, 3.2, -4, 2);
    shape.quadraticCurveTo(2, 5, 7, 1.9);
    shape.quadraticCurveTo(12, 2.6, 16, 0);
    const cloud = new Mesh(new ShapeGeometry(shape, 16), new MeshBasicMaterial({ color: "#5d79aa", transparent: true, opacity: 0.6 }));
    cloud.position.set(x, y, -120);
    cloud.scale.setScalar(size);
    return { cloud, x };
  });
  group.add(moon, ...clouds.map(({ cloud }) => cloud));
  return { group, clouds };
}

export function lighting() {
  const moonlight = new DirectionalLight("#dfe9ff", 1.5);
  moonlight.position.set(34, 30, 30);
  return [new HemisphereLight("#ffffff", "#7f8fb0", 2.1), moonlight];
}

/** Frees everything the graphics card holds for a scene. */
export function clear(scene: Scene) {
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const material of [object.material].flat()) material.dispose();
  });
  if (scene.background instanceof Texture) scene.background.dispose();
}

/** The skyline stops when `TRIAL` frames take longer than this many seconds. */
export const TRIAL_SECONDS = 1.8;
export const TRIAL = 30;

/** False when the browser draws 3D without a graphics card, which would leave little time for the form. */
export function hasGraphicsCard() {
  const context = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!context) return false;
  // Some browsers do not admit to it above, but the name of the renderer gives it away.
  const names = context.getExtension("WEBGL_debug_renderer_info");
  const name = String(context.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : context.RENDERER));
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/** Puts a position along the trip into the half-loop on either side of the view. */
export const around = (value: number, length: number) => ((((value + length / 2) % length) + length) % length) - length / 2;

/**
 * The skyline behind the account pages: Dallas, Chicago and New York at night, sliding past from right to left.
 * Throws when the browser has no WebGL. `still` draws one picture and never moves. The same happens without a graphics
 * card, and the skyline stops where it is when the computer cannot keep up, so typing in the form is never slow.
 */
export function startSkyline(canvas: HTMLCanvasElement, still: boolean) {
  let moving = !still && hasGraphicsCard();
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  scene.background = sky();
  const camera = new PerspectiveCamera(30, 1, 1, 600);
  camera.position.set(0, 11, 130);
  camera.lookAt(0, 25, 0);

  scene.add(...lighting());

  const kit = createKit();
  filler(kit);
  dallas(kit);
  const wheel = chicago(kit);
  newYork(kit);
  const pieces = kit.finish();
  scene.add(...pieces.map((piece) => piece.object));
  const { group, clouds } = heavens();
  scene.add(group);
  const water = createWater(MOON);
  const { uniforms } = water.material as ShaderMaterial;
  scene.add(water);

  const start = STARTS[Math.floor(Math.random() * STARTS.length)];
  let time = 0;

  function draw() {
    const travel = start + time * SPEED;
    for (const { object, at, offset } of pieces) object.position.x = around(at - travel, LOOP) - at + offset;
    for (const { cloud, x } of clouds) cloud.position.x = around(x - time * 0.35, 300);
    // The cabins hang level while the wheel turns.
    wheel.rotation.z = time * 0.08;
    for (const part of wheel.children) if (part.userData.level) part.rotation.z = -wheel.rotation.z;
    uniforms.time.value = time * 0.8;
    uniforms.travel.value = travel;
    renderer.render(scene, camera);
  }

  let size = "";
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    // The observer also reports the size it starts with, which is already drawn.
    if (size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    water.getRenderTarget().setSize(Math.round(width * ratio * 0.6), Math.round(height * ratio * 0.6));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw();
  }

  let last: number | null = null;
  let frames = 0;
  let spent = 0;
  function tick(now: number) {
    if (last !== null) {
      const gap = (now - last) / 1000;
      // A long gap means the tab was hidden: carry on from where it stopped.
      time += Math.min(gap, 0.1);
      frames += 1;
      spent += Math.min(gap, 0.5);
      if (spent > TRIAL_SECONDS) {
        moving = false;
        renderer.setAnimationLoop(null);
        return;
      }
      if (frames === TRIAL) {
        frames = 0;
        spent = 0;
      }
    }
    last = now;
    draw();
  }

  resize();
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  // Nothing is drawn while the skyline is scrolled out of view.
  const views = new IntersectionObserver(([entry]) => {
    last = null;
    renderer.setAnimationLoop(entry.isIntersecting && moving ? tick : null);
  });
  views.observe(canvas);

  return () => {
    sizes.disconnect();
    views.disconnect();
    renderer.setAnimationLoop(null);
    clear(scene);
    water.dispose();
    renderer.dispose();
  };
}
