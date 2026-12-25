import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Fog,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  TorusGeometry,
  WebGLRenderer,
} from "three";
import { clear, hasGraphicsCard, TRIAL, TRIAL_SECONDS } from "@/components/account/skyline/scene";

/** Meters a second. */
const SPEED = 0.55;
/** From the middle of the aisle to the front of the racks. */
const HALF = 1.6;
const RACK_HEIGHT = 3.4;
const CEILING = 4.2;
const EYE = 1.75;
/** One rack along the aisle, and how many make a section. Sections that fall behind the camera move to the far end. */
const PITCH = 0.8;
const RACKS = 8;
const SECTION = PITCH * RACKS;
/** Two ceiling lights in every section. */
const LAMPS = SECTION / 2;
/** What the aisle fades into, so it has no end. */
const HAZE = "#1a2d55";

/** Random numbers that are the same on every visit. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

type Kind = "box" | "led" | "cable";
type Part = { kind: Kind; at: [number, number, number]; size: [number, number, number]; color: Color; blink: number };

/** How much light from the ceiling reaches a spot on the racks: most at the top, right beside a lamp. */
function lamplight(y: number, z: number) {
  const beside = 0.5 + 0.5 * Math.cos((z / LAMPS) * Math.PI * 2);
  return 0.34 + (0.3 + 0.7 * beside) * (0.25 + 0.75 * (y / RACK_HEIGHT));
}

/** The parts of one section: both rows of racks, the ceiling above them and its lamps. It runs from z = 0 to -SECTION. */
function section(seed: number): Part[] {
  const chance = seeded(seed);
  const between = (low: number, high: number) => low + chance() * (high - low);
  const pick = <T,>(items: T[]) => items[Math.floor(chance() * items.length)];
  const parts: Part[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, light = lamplight(y, z)) =>
    parts.push({ kind: "box", at: [x, y, z], size: [w, h, d], color: new Color(color).multiplyScalar(light), blink: 0 });
  /** A small light. `blink` is 0 for one that stays on, or its own pace. */
  const led = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, blink = 0) =>
    parts.push({ kind: "led", at: [x, y, z], size: [w, h, d], color: new Color(color), blink });

  for (const side of [-1, 1]) {
    for (let rack = 0; rack < RACKS; rack++) {
      const z = -(rack + 0.5) * PITCH;
      const x = (inward: number) => side * (HALF + inward);
      box(x(0.65), RACK_HEIGHT / 2, z, 1.05, RACK_HEIGHT, PITCH - 0.02, "#0d1730");
      for (const edge of [-1, 1]) box(x(0.06), RACK_HEIGHT / 2, z + edge * (PITCH / 2 - 0.04), 0.14, RACK_HEIGHT, 0.055, "#3a5688");
      box(x(0.05), RACK_HEIGHT - 0.06, z, 0.14, 0.13, PITCH - 0.03, "#4a69a0");
      box(x(0.05), 0.07, z, 0.14, 0.14, PITCH - 0.03, "#22365c");
      led(x(-0.025), RACK_HEIGHT - 0.06, z + 0.22, 0.01, 0.025, 0.1, "#5f9ef5");
      // A thin line of light down one corner of the rack.
      led(x(-0.015), RACK_HEIGHT / 2, z - PITCH / 2 + 0.012, 0.012, RACK_HEIGHT - 0.35, 0.014, rack % 2 ? "#173f88" : "#2a66cc");

      const patched = chance() < 0.16;
      let y = 0.2;
      while (y < RACK_HEIGHT - 0.24) {
        const cabling = patched && y > 1.3 && y < 1.95;
        const height = cabling ? 0.12 : Math.min(pick([0.09, 0.09, 0.18, 0.18, 0.28]), RACK_HEIGHT - 0.15 - y);
        const middle = y + height / 2;
        y += height;
        if (!cabling && chance() < 0.07) continue;
        box(x(0.09), middle, z, 0.1, height - 0.016, PITCH - 0.15, pick(["#1f3258", "#263d6b", "#2c4576", "#1a2a4b"]));
        if (cabling) {
          for (let port = 0; port < 9; port++) {
            const along = z - 0.26 + port * 0.065;
            box(x(0.035), middle, along, 0.02, 0.05, 0.04, "#0a1224");
            if (chance() < 0.75) parts.push({ kind: "cable", at: [x(0.03), middle, along], size: [between(0.03, 0.055), between(0.12, 0.24), 1], color: new Color(pick(["#3f7fe0", "#5b9bff", "#2a5fb8", "#9cc4ff"])).multiplyScalar(0.55), blink: 0 });
          }
          continue;
        }
        if (height > 0.15) {
          // Drive bays, each with its own light.
          const rows = height > 0.25 ? 2 : 1;
          for (let row = 0; row < rows; row++) {
            for (let bay = 0; bay < 7; bay++) {
              const along = z - 0.27 + bay * 0.075;
              const high = middle + (row - (rows - 1) / 2) * 0.12;
              box(x(0.033), high, along, 0.02, 0.09, 0.062, "#37548a");
              if (chance() < 0.28) led(x(0.018), high - 0.03, along, 0.01, 0.01, 0.018, pick(["#5f9ef5", "#3b7fe8", "#9cc4ff"]), chance() < 0.4 ? between(0.4, 1.6) : 0);
            }
          }
        } else {
          box(x(0.034), middle, z - 0.08, 0.012, height * 0.4, 0.34, "#0c152b");
        }
        led(x(0.034), middle, z + 0.27, 0.012, 0.014, 0.014, pick(["#3b7fe8", "#5f9ef5", "#b5d2ff"]), chance() < 0.3 ? between(0.3, 1.2) : 0);
        if (chance() < 0.4) led(x(0.034), middle, z + 0.235, 0.012, 0.014, 0.014, "#2f6fd6", between(0.5, 2));
      }
    }
    // A tray full of cables above each row.
    box(side * (HALF + 0.35), CEILING - 0.42, -SECTION / 2, 0.6, 0.05, SECTION, "#2b416b", 0.8);
    for (const edge of [0.06, 0.64]) box(side * (HALF + edge), CEILING - 0.37, -SECTION / 2, 0.025, 0.13, SECTION, "#4a69a0", 0.8);
    for (let i = 0; i < 5; i++) box(side * (HALF + 0.15 + i * 0.1), CEILING - 0.36, -SECTION / 2, 0.06, 0.06, SECTION, i % 2 ? "#23477f" : "#36538a", 0.8);
    for (let i = 0; i < 4; i++) box(side * (HALF + 0.35), CEILING - 0.18, -(i + 0.5) * (SECTION / 4), 0.03, 0.42, 0.03, "#4a69a0", 0.8);
  }

  for (let i = 0; i < 2; i++) {
    const z = -(i + 1) * LAMPS;
    box(0, CEILING - 0.05, z, 0.62, 0.1, 2.02, "#2b416b", 0.9);
    led(0, CEILING - 0.11, z, 0.4, 0.03, 1.9, "#b4ccf6");
  }
  for (let i = 0; i < 4; i++) box(0, CEILING - 0.03, -(i + 0.5) * (SECTION / 4), HALF * 2, 0.07, 0.07, "#1c2d50", 0.9);
  return parts;
}

/** A soft round glow for the ceiling around a lamp. */
function halo() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgb(96 140 225 / 50%)");
    gradient.addColorStop(1, "rgb(120 165 245 / 0%)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(canvas);
}

/** Dark polished tiles. The room is built a second time below them, and shows through more where the view is flatter. */
function createFloor(length: number, haze: Fog) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { travel: { value: 0 }, haze: { value: haze.color }, near: { value: haze.near }, far: { value: haze.far } },
    vertexShader: /* glsl */ `
      varying vec3 vPlace;
      void main() {
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float travel, near, far;
      uniform vec3 haze;
      varying vec3 vPlace;
      void main() {
        vec3 away = cameraPosition - vPlace;
        float flat_ = 1.0 - normalize(away).y;
        vec2 tile = vec2(vPlace.x / 0.8, (vPlace.z - travel) / 0.8);
        vec2 width = fwidth(tile);
        vec2 edge = abs(fract(tile) - 0.5);
        vec2 seam = smoothstep(vec2(0.492) - width, vec2(0.496) + width * 0.2, edge) * clamp(1.0 - width * 3.0, 0.0, 1.0);
        float line = max(seam.x, seam.y);
        vec3 color = mix(vec3(0.0035, 0.0075, 0.019), vec3(0.018, 0.036, 0.085), line);
        float fog = smoothstep(near, far, length(away));
        gl_FragColor = vec4(mix(color, haze, fog * 0.6), mix(0.8, 0.34, flat_ * flat_) + line * 0.1);
        #include <colorspace_fragment>
      }`,
  });
  const floor = new Mesh(new PlaneGeometry(HALF * 2 + 3, length), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -length / 2 + 4;
  return { floor, travel: material.uniforms.travel };
}

/**
 * The aisle of a data center, seen from its middle, gliding forward without an end. `onReady` is called once the first
 * picture is there. Throws when the browser has no WebGL. `still` draws one picture and never moves. The same happens
 * without a graphics card, and the camera stops where it is when the computer cannot keep up.
 */
export function startAisle(canvas: HTMLCanvasElement, still: boolean, onReady: () => void) {
  let moving = !still && hasGraphicsCard();
  // Small screens show less, so they get a shorter aisle and fewer pixels.
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const count = small ? 6 : 9;
  const length = count * SECTION;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  scene.background = new Color(HAZE);
  const haze = new Fog(HAZE, 5, length - SECTION - 1);
  scene.fog = haze;
  const camera = new PerspectiveCamera(50, 1, 0.1, length + 10);
  camera.position.set(0, EYE, 0);

  const key = new DirectionalLight("#dfe9ff", 1.6);
  key.position.set(0, 3, 2);
  scene.add(new AmbientLight("#ffffff", 1.5), key);

  const time = { value: 0 };
  const shapes = { box: new BoxGeometry(1, 1, 1), led: new BoxGeometry(1, 1, 1), cable: new TorusGeometry(1, 0.09, 4, 10, Math.PI) };
  // Cables hang from the front of the rack, out into the aisle.
  shapes.cable.rotateZ(-Math.PI / 2);
  const matte = new MeshLambertMaterial();
  const lit = new MeshBasicMaterial();
  // Activity lights dim and come back, each at its own pace. Their size never changes.
  lit.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = `attribute float blink;\nuniform float time;\nvarying float vOn;\n${shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float beat = fract(time * blink + blink * 37.0);
      vOn = blink > 0.0 ? mix(0.25, 1.0, step(0.35, beat)) : 1.0;`,
    )}`;
    shader.fragmentShader = `varying float vOn;\n${shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n      diffuseColor.rgb *= vOn;")}`;
  };
  const glow = new MeshBasicMaterial({ map: halo(), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
  const sheet = new PlaneGeometry(1, 1);
  const placer = new Object3D();

  /** One section of the room above the floor, as a group, so it can be moved on its own. */
  function build(index: number) {
    const group = new Group();
    const parts = section(11 + index * 97);
    for (const kind of ["box", "led", "cable"] as const) {
      const list = parts.filter((part) => part.kind === kind);
      if (!list.length) continue;
      const mesh = new InstancedMesh(shapes[kind].clone(), kind === "led" ? lit : matte, list.length);
      list.forEach((part, i) => {
        placer.position.set(...part.at);
        placer.rotation.set(0, 0, 0);
        placer.scale.set(...part.size);
        // The loops open towards the rack they hang from.
        if (kind === "cable") {
          placer.scale.set(part.size[0], part.size[1] / 2, 0.08);
          placer.rotation.y = part.at[0] > 0 ? Math.PI : 0;
          placer.position.y -= part.size[1] / 2;
        }
        placer.updateMatrix();
        mesh.setMatrixAt(i, placer.matrix);
        mesh.setColorAt(i, part.color);
      });
      if (kind === "led") mesh.geometry.setAttribute("blink", new InstancedBufferAttribute(new Float32Array(list.map((part) => part.blink)), 1));
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    const ceiling = new Mesh(new PlaneGeometry(HALF * 2 + 3, SECTION), new MeshLambertMaterial({ color: "#0c1630" }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, CEILING, -SECTION / 2);
    group.add(ceiling);
    return group;
  }
  const sections: Group[] = [];
  const twins: Group[] = [];
  const mirror = new Group();
  mirror.scale.y = -1;
  scene.add(mirror);
  const halos = Array.from({ length: count * 2 }, () => {
    const mesh = new Mesh(sheet, glow);
    mesh.rotation.x = Math.PI / 2;
    mesh.scale.set(3.6, 4.4, 1);
    mesh.position.y = CEILING - 0.08;
    scene.add(mesh);
    return mesh;
  });
  const { floor, travel } = createFloor(length, haze);
  scene.add(floor);

  let gone = 0;
  function draw() {
    // Every section moves towards the camera. Once it is behind it, it starts again at the far end.
    sections.forEach((group, index) => {
      const behind = (((index * SECTION - gone) % length) + length) % length;
      const z = SECTION - behind;
      group.position.z = z;
      twins[index].position.z = z;
      halos[index * 2].position.z = z - LAMPS;
      halos[index * 2 + 1].position.z = z - SECTION;
    });
    travel.value = gone % SECTION;
    renderer.render(scene, camera);
  }

  let size = "";
  let compiled = false;
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    if (size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.5));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Upright screens look a little wider, or the racks would only show far away.
    camera.fov = camera.aspect < 0.85 ? 62 : 50;
    camera.updateProjectionMatrix();
    if (compiled) draw();
  }

  let last: number | null = null;
  let frames = 0;
  let spent = 0;
  function tick(now: number) {
    if (last !== null) {
      const gap = (now - last) / 1000;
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
      // A long gap means the tab was hidden: carry on from where it stopped.
      const step = Math.min(gap, 0.1);
      gone += step * SPEED;
      time.value += step;
    }
    last = now;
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

  // The room is built one section at a time and the graphics card prepares in the background, so the page is never held up.
  let stopped = false;
  async function prepare() {
    for (let index = 0; index < count; index++) {
      await new Promise((next) => setTimeout(next));
      if (stopped) return;
      const group = build(index);
      const twin = group.clone();
      sections.push(group);
      twins.push(twin);
      scene.add(group);
      mirror.add(twin);
    }
    await renderer.compileAsync(scene, camera);
    if (stopped) return;
    compiled = true;
    draw();
    views.observe(canvas);
    onReady();
  }
  void prepare();

  return () => {
    stopped = true;
    sizes.disconnect();
    views.disconnect();
    renderer.setAnimationLoop(null);
    clear(scene);
    glow.map?.dispose();
    renderer.dispose();
  };
}
