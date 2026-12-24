/**
 * The pictures on the signed-in learning paths page: an office at night with the login page's skyline in the
 * window, and one server rack per path. Runs in a browser page opened by render.mjs, so the site itself loads
 * finished pictures and no 3D code.
 */
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { SCREENS } from "./screens.js";
import { startSkyline } from "/components/account/skyline/scene.ts";

const V = (...p) => new T.Vector3(...p);
const BLACK = 0x0d1119;
/** Per path: the rack's light, its column in public/path/racks.webp, and the city in the window (0 Dallas, 1 Chicago, 2 New York). */
const LOOKS = {
  "windows-administration": { color: "#1f7bff", column: 0, city: 2 },
  "linux-administration": { color: "#ff9500", column: 3, city: 1 },
  "network-engineering": { color: "#00c9ae", column: 1, city: 0 },
  cybersecurity: { color: "#9a4dff", column: 6, city: 2 },
  "cloud-administration": { color: "#0fa8f0", column: 7, city: 1 },
};

let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Building tools that add to `root`. */
function tools(root) {
  let parent = root;
  const mat = (color, more = {}) => new T.MeshStandardMaterial({ color, roughness: 0.6, ...more });
  const light = (color, k = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) });
  const add = (geometry, x, y, z, material, rotation = [0, 0, 0]) => {
    const mesh = new T.Mesh(geometry, typeof material === "number" ? mat(material) : material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...rotation);
    mesh.castShadow = mesh.receiveShadow = !mesh.material.isMeshBasicMaterial;
    parent.add(mesh);
    return mesh;
  };
  const box = (x, y, z, w, h, d, m, r = 0, rotation) => add(r ? new RoundedBoxGeometry(w, h, d, 5, r) : new T.BoxGeometry(w, h, d), x, y, z, m, rotation);
  const cyl = (x, y, z, top, h, m, bottom = top, rotation) => add(new T.CylinderGeometry(top, bottom, h, 48), x, y, z, m, rotation);
  const ball = (x, y, z, r, m) => add(new T.SphereGeometry(r, 32, 24), x, y, z, m);
  const rod = (a, b, r, m) => {
    const way = V(...b).sub(V(...a));
    const mesh = add(new T.CylinderGeometry(r, r, way.length(), 20), 0, 0, 0, m);
    mesh.position.copy(V(...a)).addScaledVector(way, 0.5);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), way.normalize());
    return mesh;
  };
  const tube = (points, r, m) => add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => V(...p))), 40, r, 12), 0, 0, 0, m);
  const place = (x, y, z, turn, build) => {
    const group = new T.Group();
    group.position.set(x, y, z);
    group.rotation.y = turn;
    parent.add(group);
    const outer = parent;
    parent = group;
    build();
    parent = outer;
  };
  return { mat, light, add, box, cyl, ball, rod, tube, place };
}

/** An open server rack, 1.06 wide and `height` tall, facing forward. `units` is how many shelves of the picture fit. */
function rack({ mat, light, add, box }, atlas, { color, column }, height, units, strips = true) {
  const steel = mat(0x232c3d, { metalness: 0.55, roughness: 0.36 });
  const dark = mat(0x0c1119, { metalness: 0.3, roughness: 0.5 });
  const face = atlas.clone();
  face.needsUpdate = true;
  // Each column of the picture is an eighth of its width, and holds 21 shelves. The first shelf has a label on it.
  face.repeat.set(0.117, units / 21);
  face.offset.set(column / 8 + 0.0035, 1 - (units + 1) / 21);
  box(0, height / 2, -0.4, 1.06, height, 0.7, dark);
  add(new T.PlaneGeometry(0.8, height - 0.2), 0, height / 2 - 0.03, 0.012, new T.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.45, metalness: 0.25 }));
  for (const side of [-1, 1]) {
    box(side * 0.465, height / 2, 0.02, 0.13, height, 0.12, steel, 0.01);
    for (let y = 0.1; y < height - 0.12; y += 0.075) box(side * 0.425, y, 0.083, 0.02, 0.03, 0.006, dark);
    if (strips) for (let y = 0.09; y < height - 0.2; y += 0.17) box(side * 0.478, y + 0.07, 0.084, 0.034, 0.135, 0.012, light(color, 0.95));
  }
  box(0, height - 0.05, 0.02, 1.06, 0.1, 0.13, steel, 0.01);
  box(0, 0.04, 0.02, 1.06, 0.08, 0.13, steel, 0.01);
  box(0, height - 0.055, 0.09, 0.34, 0.018, 0.012, light(strips ? color : "#6cb0ff", 1.2));
}

/** The login page's skyline as a still picture. */
function skyline(city, width, height) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, { width: `${width}px`, height: `${height}px`, display: "block" });
  document.body.append(canvas);
  const random = Math.random;
  // The skyline picks its first city at random.
  Math.random = () => (city + 0.5) / 3;
  const stop = startSkyline(canvas, true);
  Math.random = random;
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext("2d").drawImage(canvas, 0, 0);
  stop();
  canvas.remove();
  const texture = new T.CanvasTexture(copy);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

function walnut() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  g.fillStyle = "#7a4a2c";
  g.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 900; i++) {
    const y = rand() * 512;
    g.strokeStyle = rand() < 0.6 ? `rgba(38,18,8,${0.05 + rand() * 0.16})` : `rgba(214,150,96,${0.03 + rand() * 0.1})`;
    g.lineWidth = 0.6 + rand() * 2.4;
    const x = rand() * 2048 - 300;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + 260, y + rand() * 14 - 7, x + 520, y + rand() * 14 - 7, x + 500 + rand() * 900, y + rand() * 10 - 5);
    g.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

function office(root, atlas, slug) {
  const kit = tools(root);
  const { mat, light, add, box, cyl, ball, rod, tube, place } = kit;
  const metal = mat(0x1c2433, { metalness: 0.6, roughness: 0.35 });
  const black = mat(BLACK, { roughness: 0.42, metalness: 0.2 });
  const wall = mat(0x18202f, { roughness: 0.85 });

  // The city, behind a window wall
  add(new T.PlaneGeometry(11.6, 3.5), 0, 1.5, -6, new T.MeshBasicMaterial({ map: skyline(LOOKS[slug].city, 1500, 453), color: new T.Color(1.15, 1.15, 1.15) }));
  for (const x of [-2.36, -1.52, -0.5, 0.52, 1.5]) box(x, 1.8, -1.3, x === -2.36 ? 0.16 : 0.055, 3, 0.12, black);
  box(0, 0.42, -1.3, 7, 0.94, 0.16, wall);
  box(0, 0.905, -1.22, 7, 0.04, 0.34, black, 0.01);
  box(-3.3, 1.8, -1.3, 1.8, 3.4, 0.2, wall);
  box(3.1, 1.8, -1.45, 2.4, 3.4, 0.2, wall);
  box(0, 0.0, 0, 9, 0.04, 5, mat(0x141b28));

  // Desk
  const wood = new T.MeshStandardMaterial({ map: walnut(), roughness: 0.38 });
  box(0.1, 0.72, 0.1, 4.1, 0.06, 1.02, wood, 0.014);
  box(0.1, 0.66, 0.56, 4, 0.08, 0.03, mat(0x3a2215));

  // Two monitors, turned slightly in
  const [left, right] = SCREENS[slug]();
  [[-0.5, 0.07, left], [0.52, -0.05, right]].forEach(([x, turn, map]) =>
    place(x, 0.75, -0.08, turn, () => {
      box(0, 0.012, 0, 0.34, 0.022, 0.22, metal, 0.01);
      box(0, 0.13, -0.045, 0.075, 0.25, 0.03, metal, 0.01);
      box(0, 0.42, 0, 0.98, 0.585, 0.036, black, 0.014);
      add(new T.PlaneGeometry(0.952, 0.553), 0, 0.424, 0.0185, new T.MeshBasicMaterial({ map, color: new T.Color(1.12, 1.12, 1.12) }));
      const spill = new T.RectAreaLight(0x4f8fe8, 1.5, 0.95, 0.55);
      spill.position.set(x, 1.17, -0.05);
      spill.lookAt(x, 0.9, 2);
      root.add(spill);
    }),
  );

  // Keyboard, mouse, mug
  place(-0.02, 0.75, 0.33, 0.03, () => {
    box(0, 0.014, 0, 0.72, 0.022, 0.23, black, 0.01);
    const key = mat(0x2b3447, { roughness: 0.5 });
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 17; i++) {
        if (row === 4 && i > 4 && i < 10) continue;
        box(-0.328 + i * 0.041, 0.031, -0.084 + row * 0.042, 0.034, 0.014, 0.034, key, 0.005);
      }
    }
    box(-0.041, 0.031, 0.084, 0.195, 0.014, 0.034, key, 0.005);
  });
  box(0.64, 0.752, 0.33, 0.36, 0.005, 0.28, mat(0x111826), 0.002);
  const mouse = ball(0.64, 0.762, 0.33, 0.05, black);
  mouse.scale.set(0.72, 0.5, 1.15);
  place(1.0, 0.75, 0.16, -0.5, () => {
    const mug = mat(0x222d42, { roughness: 0.35 });
    cyl(0, 0.066, 0, 0.056, 0.13, mug, 0.05);
    cyl(0, 0.131, 0, 0.048, 0.003, mat(0x2a160c, { roughness: 0.2 }));
    add(new T.TorusGeometry(0.036, 0.009, 16, 32), 0.062, 0.066, 0, mug);
  });

  // Books
  [[0x24395f, 0.46, 0.05], [0x3a4258, 0.42, 0.042], [0x1d2a44, 0.36, 0.036]].reduce((y, [color, w, h], i) => {
    place(-1.2 + i * 0.015, y, 0.3, 0.12 - i * 0.13, () => {
      box(0, h / 2, 0, w, h, 0.27, color, 0.006);
      box(0.004, h / 2, 0.004, w - 0.012, h - 0.014, 0.268, 0xc9c2b2);
    });
    return y + h;
  }, 0.75);

  // Desk lamp
  const lampAt = V(-1.14, 1.37, 0.12);
  cyl(-1.42, 0.762, -0.08, 0.11, 0.024, black);
  rod([-1.42, 0.77, -0.08], [-1.46, 1.22, -0.1], 0.013, metal);
  ball(-1.46, 1.22, -0.1, 0.026, black);
  rod([-1.46, 1.22, -0.1], [-1.24, 1.52, 0.03], 0.013, metal);
  ball(-1.24, 1.52, 0.03, 0.026, black);
  place(-1.2, 1.45, 0.06, 0, () => {
    const shade = new T.LatheGeometry([[0.03, 0.12], [0.055, 0.11], [0.075, 0.05], [0.15, -0.07], [0.156, -0.07]].map(([x, y]) => new T.Vector2(x, y)), 64);
    add(shade, 0, 0, 0, mat(0x141a26, { side: T.DoubleSide, roughness: 0.35, metalness: 0.4 }), [-0.3, 0, 0.36]);
    ball(0.014, -0.035, 0.012, 0.045, light("#ffab45", 3.4));
    const inside = new T.PointLight(0xffb469, 0.12, 0.6, 1.5);
    inside.position.set(0.02, -0.06, 0.02);
    root.add(inside);
    inside.position.add(V(-1.2, 1.45, 0.06));
  });

  // Plant
  place(-1.66, 0.75, 0.16, 0, () => {
    cyl(0, 0.15, 0, 0.17, 0.3, mat(0x4a5569, { roughness: 0.8 }), 0.125);
    cyl(0, 0.296, 0, 0.155, 0.01, mat(0x1e140d));
    const greens = [0x2f6b3a, 0x3f8248, 0x24552f].map((color) => mat(color, { side: T.DoubleSide, roughness: 0.5 }));
    for (let i = 0; i < 70; i++) {
      const turn = i * 2.4;
      const reach = 0.1 + rand() * 0.27;
      const rise = 0.3 + rand() * 0.34 - reach * 0.45;
      const leaf = leafGeometry(reach, rise, 0.022 + rand() * 0.016);
      add(leaf, 0, 0.28, 0, greens[i % 3], [0, turn, 0]);
    }
  });

  // Rack beside the desk, with blue patch cables down one side
  place(1.72, 0, -0.52, -0.3, () => {
    rack(kit, atlas, { ...LOOKS[slug], column: 1 }, 2.62, 17, false);
    box(0.62, 1.31, -0.25, 0.04, 2.62, 0.8, metal);
  });

  // Chair, close to the camera and turned towards the desk
  place(0.86, 0.13, 0.98, 0.42, () => {
    const cloth = mat(0x34435f, { roughness: 0.9 });
    const frame = mat(0x1d2636, { roughness: 0.35, metalness: 0.4 });
    // The back curves around the sitter and leans away. `u` and `v` run from -1 to 1 across and up it.
    const at = (u, v) => [u * (0.29 - 0.035 * v), 0.95 + v * 0.36, 0.34 + v * 0.07 - u * u * 0.075 + v * v * 0.02];
    const back = new T.PlaneGeometry(2, 2, 24, 24);
    const spot = back.attributes.position;
    for (let i = 0; i < spot.count; i++) {
      // Rounded corners
      const u = spot.getX(i);
      const v = spot.getY(i);
      spot.setXYZ(i, ...at(u * Math.sqrt(1 - (v * v) / 5), v * Math.sqrt(1 - (u * u) / 5)));
    }
    back.computeVertexNormals();
    const weave = document.createElement("canvas");
    weave.width = weave.height = 64;
    const g = weave.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#59647a";
    for (const [x, y] of [[6, 6], [38, 38]]) g.fillRect(x, y, 20, 20);
    const mesh = new T.CanvasTexture(weave);
    mesh.wrapS = mesh.wrapT = T.RepeatWrapping;
    mesh.repeat.set(26, 32);
    mesh.anisotropy = 16;
    add(back, 0, 0, 0, mat(0x2d3a54, { map: mesh, roughness: 0.8, side: T.DoubleSide }));
    const edge = Array.from({ length: 64 }, (_, i) => {
      const turn = (i / 64) * 2 * Math.PI;
      const c = Math.cos(turn);
      const d = Math.sin(turn);
      const u = Math.sign(c) * Math.abs(c) ** 0.35;
      const v = Math.sign(d) * Math.abs(d) ** 0.35;
      return V(...at(u * 0.93, v * 0.95));
    });
    add(new T.TubeGeometry(new T.CatmullRomCurve3(edge, true), 200, 0.02, 14, true), 0, 0, 0, frame);
    tube([at(0, 0.3), [0, 0.85, 0.42], [0, 0.6, 0.38], [0, 0.44, 0.1]], 0.026, frame);
    tube([[-0.27, 0.8, 0.31], [0, 0.82, 0.41], [0.27, 0.8, 0.31]], 0.014, frame);
    box(0, 0.5, 0, 0.58, 0.09, 0.56, cloth, 0.04);
    cyl(0, 0.3, 0, 0.03, 0.36, frame);
    for (const side of [-1, 1]) {
      tube([[side * 0.28, 0.5, 0.1], [side * 0.36, 0.58, 0.08], [side * 0.36, 0.7, 0.04]], 0.017, frame);
      box(side * 0.36, 0.715, 0, 0.075, 0.032, 0.3, frame, 0.015);
    }
  });
  return lampAt;
}

/** One arching leaf that starts at the stem and hangs over. */
function leafGeometry(reach, rise, width) {
  const steps = 14;
  const points = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = reach * t * (0.55 + 0.75 * t);
    const y = rise * Math.sin(t * 2.1);
    const blade = t < 0.4 ? 0.05 : Math.sin(((t - 0.4) / 0.6) * Math.PI) ** 0.75;
    const w = width * Math.max(blade, 0.05);
    points.push(x, y + w * 0.25, w, x, y, 0, x, y + w * 0.25, -w);
    if (i < steps) for (const k of [0, 1]) index.push(i * 3 + k, i * 3 + k + 1, i * 3 + k + 3, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function cabinet(root, atlas, slug) {
  const kit = tools(root);
  const { mat, box, place, light } = kit;
  const look = LOOKS[slug];
  rack(kit, atlas, look, 1.72, 9);
  const door = mat(0x182130, { metalness: 0.5, roughness: 0.4 });
  for (const side of [-1, 1]) {
    // Doors, open towards the camera
    place(side * 0.55, 0, 0.08, side * 0.62, () => {
      box(side * 0.24, 0.86, 0, 0.48, 1.74, 0.035, door, 0.01);
      box(side * 0.24, 0.86, 0.022, 0.38, 1.6, 0.01, mat(0x0d131d, { roughness: 0.7 }));
      box(side * 0.42, 0.82, 0.032, 0.02, 0.22, 0.02, mat(0x4a5a75, { metalness: 0.7, roughness: 0.3 }), 0.005);
    });
    box(side * 1.62, 0.9, -0.5, 1, 2.2, 0.6, mat(0x0e1522));
  }
  box(0, 0.9, -0.95, 5, 3, 0.1, mat(0x0c1220));
  box(0, 1.78, -0.1, 5, 0.05, 0.9, mat(0x111a2a));
  for (const side of [-1, 1]) box(side * 1.35, 1.745, 0.1, 0.5, 0.012, 0.04, light("#9db8e6", 0.8));
}

/**
 * Draws many times with the lights and the camera moved a little each time, and keeps the average.
 * That gives soft shadows, dark corners and smooth edges.
 */
function average(renderer, scene, camera, width, height, passes, shake) {
  const options = { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter };
  const one = new T.WebGLRenderTarget(width, height, { ...options, type: T.HalfFloatType });
  const sum = new T.WebGLRenderTarget(width, height, { ...options, depthBuffer: false });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertexShader = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const pass = (fragmentShader, map, more) => new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { map: { value: map } }, depthTest: false, depthWrite: false, ...more });
  // Clipped, so a tiny bright light does not leave jagged edges.
  const adding = pass(`uniform sampler2D map; varying vec2 at; void main() { gl_FragColor = vec4(min(texture2D(map, at).rgb, vec3(4.0)) / ${passes}.0, 1.0); }`, one.texture, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  const showing = pass("uniform sampler2D map; varying vec2 at; void main() { gl_FragColor = vec4(texture2D(map, at).rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}", sum.texture);
  renderer.setRenderTarget(sum);
  renderer.clear();
  for (let i = 0; i < passes; i++) {
    camera.setViewOffset(width, height, rand() - 0.5, rand() - 0.5, width, height);
    shake(i);
    renderer.autoClear = true;
    renderer.setRenderTarget(one);
    renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.setRenderTarget(sum);
    quad.material = adding;
    renderer.render(quad, flat);
  }
  renderer.setRenderTarget(null);
  quad.material = showing;
  renderer.render(quad, flat);
}

export async function renderPicture({ kind, slug, width, height }) {
  const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setClearColor(0x080d18);
  document.body.append(renderer.domElement);
  RectAreaLightUniformsLib.init();

  const atlas = await new T.TextureLoader().loadAsync("/public/path/racks.webp");
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 16;
  const scene = new T.Scene();
  scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  const shadowed = (light, reach) => {
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.normalBias = 0.012;
    light.shadow.bias = -0.0003;
    if (light.isDirectionalLight) Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 20 });
    scene.add(light, light.target);
    return light;
  };
  // Light from everywhere above, one direction at a time.
  const around = shadowed(new T.DirectionalLight(0x9db8e6, 1), 3.6);
  const key = shadowed(new T.DirectionalLight(0xdbe7ff, 1), 3.6);
  const passes = 128;
  const fromAbove = () => {
    const turn = rand() * 2 * Math.PI;
    const out = Math.sqrt(rand());
    return V(Math.cos(turn) * out, Math.sqrt(1 - out * out) + 0.05, Math.sin(turn) * out).multiplyScalar(8);
  };

  if (kind === "office") {
    scene.environmentIntensity = 0.16;
    renderer.toneMappingExposure = 1.15;
    const camera = new T.PerspectiveCamera(24, width / height, 0.1, 30);
    camera.position.set(0, 1.78, 4.05);
    camera.lookAt(0, 1.43, 0);
    const lampAt = office(scene, atlas, slug);
    const lamp = shadowed(new T.SpotLight(0xffb469, 26, 5, 1.05, 0.7, 1.9));
    around.intensity = 0.9;
    key.intensity = 0.55;
    average(renderer, scene, camera, width, height, passes, () => {
      around.position.copy(fromAbove());
      key.position.set(-3 + rand() * 1.5, 5 + rand(), 6 + rand() * 1.5);
      lamp.position.copy(lampAt).add(V((rand() - 0.5) * 0.16, 0, (rand() - 0.5) * 0.16));
      lamp.target.position.set(-0.98, 0.7, 0.26);
    });
  } else {
    scene.environmentIntensity = 0.3;
    renderer.toneMappingExposure = 1.15;
    const camera = new T.PerspectiveCamera(26, width / height, 0.1, 30);
    camera.position.set(0, 1.12, 3.35);
    camera.lookAt(0, 0.985, 0);
    cabinet(scene, atlas, slug);
    around.intensity = 1.1;
    key.intensity = 1.1;
    const color = LOOKS[slug].color;
    for (const side of [-1, 1]) {
      const strip = new T.RectAreaLight(color, 9, 0.07, 1.6);
      strip.position.set(side * 0.5, 0.86, 0.13);
      strip.lookAt(side * 1.1, 0.86, 1);
      scene.add(strip);
    }
    average(renderer, scene, camera, width, height, passes, () => {
      around.position.copy(fromAbove());
      key.position.set(-1.5 + rand() * 3, 4 + rand(), 6);
    });
  }
  return renderer.domElement.toDataURL("image/png");
}
