import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  TorusGeometry,
  Vector2,
  WebGLRenderer,
} from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { clear, hasGraphicsCard } from "@/components/account/skyline/scene";
import { drawFronts } from "./faces";
import { CEILING, HALF, LAMPS, RACK, section, SECTION, type Kind, type Part } from "./section";

/** Meters a second: a slow, floating walk. */
const SPEED = 0.45;
/** The most pixels drawn at once. A large, sharp screen shows them a little enlarged, so the movement stays smooth. */
const PIXELS = 1_500_000;
const FEWEST_PIXELS = 500_000;
/** The number of frames looked at to tell whether the computer keeps up, and the longest they may take on average. */
const SAMPLE = 45;
const LATE = 0.0205;
const TOO_LATE = 0.06;
const EYE = 1.22;
/** What the aisle fades into, so it has no end. */
const HAZE = "#143262";

/** A picture drawn once on a canvas. */
function picture(size: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) draw(context);
  return new CanvasTexture(canvas);
}

/** What the metal reflects: a plain room with a row of ceiling lights. */
function surroundings(renderer: WebGLRenderer) {
  const room = new Scene();
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, light: number) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(light * 0.72, light * 0.86, light * 1.15) }));
    mesh.position.set(x, y, z);
    room.add(mesh);
  };
  room.background = new Color(0.09, 0.14, 0.27);
  add(12, 0.1, 12, 0, 3, 0, 0.14);
  add(12, 0.1, 12, 0, -2, 0, 0.06);
  for (let i = -3; i <= 3; i++) add(1.6, 0.05, 0.4, 0, 2.9, i * 1.9, 3);
  const maker = new PMREMGenerator(renderer);
  const target = maker.fromScene(room, 0.03);
  maker.dispose();
  clear(room);
  return target;
}

/** Polished floor tiles that show a soft reflection of the room. */
function createFloor(length: number, haze: Fog) {
  const floor = new Reflector(new PlaneGeometry(HALF * 2 + 0.1, length), {
    clipBias: 0.001,
    shader: {
      name: "AisleFloor",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, travel: { value: 0 }, haze: { value: haze.color }, near: { value: haze.near }, far: { value: haze.far } },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vUv;
        varying vec3 vPlace;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float travel, near, far;
        uniform vec3 haze;
        varying vec4 vUv;
        varying vec3 vPlace;
        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec3 away = cameraPosition - vPlace;
          float distance_ = length(away);
          // The pattern repeats with every section, so nothing changes when the loop starts over.
          vec2 p = vec2(vPlace.x + 0.3, mod(vPlace.z - travel, ${SECTION.toFixed(2)}));
          vec2 tile = p / ${RACK.toFixed(2)};
          vec2 width = fwidth(vec2(vPlace.x, vPlace.z) / ${RACK.toFixed(2)});
          vec2 edge = 0.5 - abs(fract(tile) - 0.5);
          vec2 seam = (1.0 - smoothstep(vec2(0.003), vec2(0.005) + width, edge)) * clamp(1.0 - width * 2.5, 0.0, 1.0);
          float line = max(seam.x, seam.y);
          float shade = 0.9 + 0.2 * hash(floor(tile) + 3.0);
          float speck = mix(noise(p * 260.0), 0.5, clamp(distance_ * 0.25, 0.0, 1.0));
          float pool = 0.5 + 0.5 * cos((p.y / ${LAMPS.toFixed(4)} + 0.5) * 6.2832);
          float corner = 0.45 + 0.55 * smoothstep(${HALF.toFixed(2)}, ${(HALF - 0.45).toFixed(2)}, abs(vPlace.x));
          vec3 base = vec3(0.03, 0.039, 0.058) * shade * (0.82 + 0.36 * speck) * (0.6 + 0.4 * pool) * corner;

          // The polish is a little uneven, which blurs the reflection, more so along the view.
          vec2 uv = vUv.xy / vUv.w;
          float wave = (noise(p * 3.0) - 0.5) * 0.0008;
          float grain = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5;
          vec3 mirror = vec3(0.0);
          float total = 0.0;
          for (int i = 0; i < 9; i++) {
            float a = (float(i) - 4.0 + grain) / 4.0;
            float weight = exp(-a * a * 2.0);
            vec2 shift = vec2(wave, a * 0.03);
            mirror += texture2D(tDiffuse, clamp(uv + shift, 0.001, 0.999)).rgb * weight;
            total += weight;
          }
          mirror /= total;
          float reflects = 0.1 + 0.62 * pow(1.0 - normalize(away).y, 3.0);
          vec3 color = mix(base, mirror, reflects * (1.0 - line * 0.7)) * (1.0 - line * 0.75);
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // Last, like the haze on everything else, so the floor ends in exactly the same color.
          gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(haze, 1.0)).rgb, smoothstep(near, far, distance_));
        }`,
    },
  });
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -length / 2 + 2;
  return { floor, travel: (floor.material as ShaderMaterial).uniforms.travel };
}

/**
 * The aisle of a data center, seen from its middle, gliding forward without an end. `onReady` is called once the first
 * picture is there. Throws when the browser has no WebGL. `still` draws one picture and never moves. The same happens
 * without a graphics card, and a computer that
 * cannot keep up gets a less sharp picture first, and a still one only when that does not help.
 */
export function startAisle(canvas: HTMLCanvasElement, still: boolean, onReady: () => void) {
  let moving = !still && hasGraphicsCard();
  // Small screens show less, so they get a shorter aisle, smaller textures and fewer pixels.
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const count = small ? 4 : 6;
  const length = count * SECTION;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  // Reading the shader logs would make the page wait for the graphics card.
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  const scene = new Scene();
  scene.background = new Color(HAZE);
  const haze = new Fog(HAZE, 3, length - SECTION - 0.5);
  scene.fog = haze;
  const camera = new PerspectiveCamera(50, 1, 0.05, length + 5);
  camera.position.set(0, EYE, 0);

  // The room is dark: a little cool light from above and a blue tinge in the shadows. Each side light reaches the row of racks across from it.
  scene.add(new HemisphereLight("#8fb4f5", "#2f5cb4", 1.15));
  for (const side of [-1, 1]) {
    const light = new DirectionalLight("#cfe0ff", 0.95);
    light.position.set(side * 1.3, 1.1, 0.8);
    scene.add(light);
  }
  const around = surroundings(renderer);
  scene.environment = around.texture;
  scene.environmentIntensity = 0.9;

  const time = { value: 0 };
  const moved = { value: 0 };
  /** Light falls in pools below the lamps and gets weaker towards the floor. */
  const inRoom = (material: Material, change?: (shader: { vertexShader: string; fragmentShader: string }) => void) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { time, moved });
      shader.vertexShader = `varying vec3 vRoom;\n${shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n      vRoom = (inverse(viewMatrix) * mvPosition).xyz;",
      )}`;
      shader.fragmentShader = `uniform float time, moved;\nvarying vec3 vRoom;\n${shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float pool = 0.5 + 0.5 * cos(((vRoom.z - moved) / ${LAMPS.toFixed(4)} + 0.5) * 6.2832);
        float height = clamp(vRoom.y / 2.1, 0.0, 1.0);
        float lamps = (0.68 + 0.32 * pool) * (0.5 + 0.5 * height);
        outgoingLight = (outgoingLight - totalEmissiveRadiance) * lamps + totalEmissiveRadiance;
        #include <opaque_fragment>`,
      )}`;
      change?.(shader);
    };
    return material;
  };

  const sheet = drawFronts(small ? 1024 : 2048, renderer.capabilities.getMaxAnisotropy());
  const mesh = picture(64, (context) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 64, 64);
    context.globalCompositeOperation = "destination-out";
    for (const [x, y] of [[16, 16], [48, 16], [0, 48], [32, 48], [64, 48]]) {
      context.beginPath();
      context.arc(x, y, 12.5, 0, 7);
      context.fill();
    }
  });
  mesh.wrapS = mesh.wrapT = RepeatWrapping;
  mesh.repeat.set(55, 200);
  mesh.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const materials: Record<Kind, Material> = {
    metal: inRoom(new MeshStandardMaterial({ roughness: 0.48, metalness: 0.35 })),
    cable: inRoom(new MeshStandardMaterial({ roughness: 0.6, metalness: 0 })),
    door: inRoom(new MeshStandardMaterial({ roughness: 0.5, metalness: 0.5, map: mesh, transparent: true })),
    lamp: new MeshBasicMaterial({ color: new Color(0.3, 0.48, 0.86) }),
    face: inRoom(
      new MeshStandardMaterial({
        map: sheet.color,
        emissive: "#ffffff",
        emissiveIntensity: 3,
        emissiveMap: sheet.light,
        bumpMap: sheet.relief,
        bumpScale: 1.6,
        roughness: 1,
        metalness: 1,
        roughnessMap: sheet.finish,
        metalnessMap: sheet.finish,
      }),
      (shader) => {
        shader.vertexShader = `attribute vec4 rect;\nattribute float own;\nvarying float vOwn;\n${shader.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
          vec2 at = rect.xy + uv * rect.zw;
          vMapUv = at;
          vEmissiveMapUv = at;
          vBumpMapUv = at;
          vRoughnessMapUv = at;
          vMetalnessMapUv = at;
          vOwn = own;`,
        )}`;
        // Activity lights go off and on, each at its own pace.
        shader.fragmentShader = `varying float vOwn;\n${shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          float pace = texture2D(roughnessMap, vRoughnessMapUv).r;
          totalEmissiveRadiance *= pace > 0.08 ? mix(0.12, 1.0, step(0.4, fract(floor(pace * 40.0) * 0.37 + vOwn + time * (0.5 + pace * 1.6)))) : 1.0;`,
        )}`;
      },
    ),
  };
  const shapes = {
    metal: new BoxGeometry(1, 1, 1),
    lamp: new BoxGeometry(1, 1, 1),
    face: new PlaneGeometry(1, 1),
    door: new PlaneGeometry(1, 1),
    cable: new TorusGeometry(1, 0.085, 5, 10, Math.PI).rotateZ(-Math.PI / 2),
  };
  const ceilingLook = picture(256, (context) => {
    context.fillStyle = "#a9abac";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      context.fillStyle = Math.random() < 0.5 ? "rgb(60 60 62 / 35%)" : "rgb(215 215 215 / 25%)";
      context.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  });
  ceilingLook.wrapS = ceilingLook.wrapT = RepeatWrapping;
  ceilingLook.repeat.set(6, 10);
  const ceiling = inRoom(new MeshStandardMaterial({ map: ceilingLook, color: "#6d6f71", roughness: 0.95 }));
  const glow = new MeshBasicMaterial({
    map: picture(128, (context) => {
      const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "rgb(120 165 245 / 22%)");
      gradient.addColorStop(0.4, "rgb(120 165 245 / 7%)");
      gradient.addColorStop(1, "rgb(120 165 245 / 0%)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
    }),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  // Far away the glow fades out, instead of piling up at the end of the aisle.
  glow.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", "gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar * 0.6, vFogDepth);");
  };

  const placer = new Object3D();
  /** One section of the room above the floor, as a group, so it can be moved on its own. */
  function build(index: number) {
    const group = new Group();
    const byKind = new Map<Kind, Part[]>();
    for (const part of section(23 + index * 131, sheet.faces)) {
      const kind = part.kind;
      byKind.set(kind, [...(byKind.get(kind) ?? []), part]);
    }
    for (const [kind, list] of byKind) {
      const geometry = shapes[kind].clone();
      const many = new InstancedMesh(geometry, materials[kind], list.length);
      list.forEach((part, i) => {
        placer.position.set(...part.at);
        placer.scale.set(...part.size);
        // Fronts and doors look into the aisle, and cables hang out into it.
        placer.rotation.set(0, kind === "face" || kind === "door" ? (-part.side * Math.PI) / 2 : kind === "cable" && part.side > 0 ? Math.PI : 0, 0);
        placer.updateMatrix();
        many.setMatrixAt(i, placer.matrix);
        many.setColorAt(i, new Color(part.color));
      });
      if (kind === "face") {
        geometry.setAttribute("rect", new InstancedBufferAttribute(new Float32Array(list.flatMap((part) => part.face!.rect)), 4));
        geometry.setAttribute("own", new InstancedBufferAttribute(new Float32Array(list.map((_, i) => (i * 0.618) % 1)), 1));
      }
      many.computeBoundingSphere();
      group.add(many);
    }
    const above = new Mesh(new PlaneGeometry(3.6, SECTION), ceiling);
    above.rotation.x = Math.PI / 2;
    above.position.set(0, CEILING, -SECTION / 2);
    group.add(above);
    for (let i = 0; i < 3; i++) {
      const halo = new Mesh(new PlaneGeometry(2.6, 1.5), glow);
      halo.position.set(0, CEILING - 0.03, -(i + 0.5) * LAMPS);
      group.add(halo);
    }
    return group;
  }
  const sections: Group[] = [];
  const { floor, travel } = createFloor(length, haze);
  scene.add(floor);

  let gone = 0;
  function draw() {
    // Every section moves towards the camera. Once it is behind it, it starts again at the far end.
    sections.forEach((group, index) => {
      group.position.z = SECTION - ((((index * SECTION - gone) % length) + length) % length);
    });
    travel.value = moved.value = gone % SECTION;
    renderer.render(scene, camera);
  }

  let size = "";
  let compiled = false;
  const pixels = new Vector2();
  /** Lowered on a slow computer. */
  let budget = PIXELS;
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    if (size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5, Math.sqrt(budget / (width * height))));
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(pixels).multiplyScalar(0.4);
    floor.getRenderTarget().setSize(Math.round(pixels.x), Math.round(pixels.y));
    camera.aspect = width / height;
    // Upright screens look a little wider, or the racks would only show far away.
    camera.fov = camera.aspect < 0.85 ? 62 : 50;
    camera.updateProjectionMatrix();
    if (compiled) draw();
  }

  let last: number | null = null;
  let frames = 0;
  let spent = 0;
  let slow = 0;
  function tick(now: number) {
    if (last !== null) {
      const gap = (now - last) / 1000;
      frames += 1;
      spent += Math.min(gap, 0.5);
      if (frames === SAMPLE) {
        const average = spent / SAMPLE;
        slow = average > LATE ? slow + 1 : 0;
        frames = 0;
        spent = 0;
        // One slow moment is no reason to change anything.
        if (slow === 2) {
          slow = 0;
          if (budget > FEWEST_PIXELS) {
            budget = Math.max(FEWEST_PIXELS, budget * 0.7);
            size = "";
            resize();
          } else if (average > TOO_LATE) {
            moving = false;
            renderer.setAnimationLoop(null);
            return;
          }
        }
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
      sections.push(group);
      scene.add(group);
    }
    // One after the other: only the last set of shaders that was asked for is waited for.
    await renderer.compileAsync(scene, camera);
    if (stopped) return;
    renderer.setRenderTarget(floor.getRenderTarget());
    const mirrored = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await mirrored;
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
    for (const texture of [sheet.color, sheet.light, sheet.relief, sheet.finish, mesh, ceilingLook, glow.map]) texture?.dispose();
    around.dispose();
    floor.dispose();
    renderer.dispose();
  };
}
