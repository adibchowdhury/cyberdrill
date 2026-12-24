/**
 * The small rooms on the dashboard's "Active project" card. Furniture follows the HackLynx office kit
 * (components/scenes/hacklynx-office/office.ts), relit for a night-time navy page. Runs in a browser page
 * opened by render.mjs, which saves each room as a picture so the dashboard loads no 3D code.
 */
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const pi = Math.PI;
const INK = 0x2a2f3c;
const BLACK = 0x10141d;
const STEEL = 0x9aa3b2;
const CREAM = 0xe8e1d4;
const OAK = 0xc99a68;

function screenTexture(kind) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 300;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 512, 300);
  grad.addColorStop(0, "#0a3fc4");
  grad.addColorStop(1, "#2f9bff");
  g.fillStyle = kind === "windows" || kind === "cloud" ? grad : "#081226";
  g.fillRect(0, 0, 512, 300);
  const bar = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  if (kind === "windows") {
    for (const [x, y] of [[182, 76], [262, 76], [182, 156], [262, 156]]) bar(x, y, 72, 72, "#eaf6ff");
  } else if (kind === "cloud") {
    g.fillStyle = "#eaf6ff";
    for (const [x, y, r] of [[200, 170, 44], [256, 134, 62], [318, 166, 48]]) {
      g.beginPath();
      g.arc(x, y, r, 0, 2 * pi);
      g.fill();
    }
    bar(200, 160, 120, 54, "#eaf6ff");
  } else if (kind === "terminal") {
    for (let i = 0; i < 9; i++) {
      bar(28, 30 + i * 29, 16, 10, "#ffcf5c");
      bar(56, 30 + i * 29, 90 + ((i * 97) % 260), 10, i % 3 ? "#7dffa8" : "#a9c8f2");
    }
  } else if (kind === "soc") {
    bar(0, 0, 512, 34, "#16305f");
    g.strokeStyle = "#53b3ff";
    g.lineWidth = 7;
    g.beginPath();
    [180, 150, 168, 110, 132, 74, 100, 60].forEach((y, i) => g[i ? "lineTo" : "moveTo"](26 + i * 42, y));
    g.stroke();
    for (let i = 0; i < 6; i++) bar(26 + i * 52, 280 - 14 * ((i * 5) % 6) - 14, 32, 14 * ((i * 5) % 6) + 14, i === 3 ? "#ff6b7a" : "#7a5cff");
    for (let i = 0; i < 6; i++) bar(362, 58 + i * 38, 126, 20, i === 1 ? "#ff6b7a" : "#1f4488");
  } else {
    g.strokeStyle = "#2fd3c6";
    g.lineWidth = 6;
    const dots = [[256, 60], [120, 160], [392, 160], [64, 250], [180, 250], [330, 250], [450, 250]];
    for (const [a, b] of [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]]) {
      g.beginPath();
      g.moveTo(...dots[a]);
      g.lineTo(...dots[b]);
      g.stroke();
    }
    for (const [x, y] of dots) {
      g.fillStyle = "#c9fff8";
      g.beginPath();
      g.arc(x, y, 20, 0, 2 * pi);
      g.fill();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export function buildRoom(kind) {
  const root = new T.Group();
  const leds = [];
  let parent = root;
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mat = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.62, ...opts });
  const glow = (color, k = 1.6) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), toneMapped: false });

  function add(geo, x, y, z, material, rot = [0, 0, 0]) {
    const mesh = new T.Mesh(geo, typeof material === "number" ? mat(material) : material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...rot);
    mesh.castShadow = mesh.receiveShadow = !(mesh.material instanceof T.MeshBasicMaterial);
    parent.add(mesh);
    return mesh;
  }
  const box = (x, y, z, w, h, d, m = INK, r = 0, rot) => add(r ? new RoundedBoxGeometry(w, h, d, 4, r) : new T.BoxGeometry(w, h, d), x, y, z, m, rot);
  const cyl = (x, y, z, r, h, m = INK, bottom = r, rot) => add(new T.CylinderGeometry(r, bottom, h, 28), x, y, z, m, rot);
  function rod(a, b, r, m = INK) {
    const p = new T.Vector3(...a);
    const v = new T.Vector3(...b).sub(p);
    const mesh = add(new T.CylinderGeometry(r, r, v.length(), 10), 0, 0, 0, m);
    mesh.position.copy(p).addScaledVector(v, 0.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  }
  function place(x, z, turn, fn) {
    const group = new T.Group();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    parent.add(group);
    const old = parent;
    parent = group;
    fn();
    parent = old;
  }

  const metal = mat(0x1a2030, { metalness: 0.55, roughness: 0.38 });
  const wood = mat(OAK, { roughness: 0.5 });

  function rack(x, z, turn = 0, cables = false) {
    place(x, z, turn, () => {
      box(0, 1.2, 0, 1.06, 2.4, 1.1, metal, 0.035);
      for (const side of [-1, 1]) box(side * 0.49, 1.2, 0.56, 0.05, 2.36, 0.05, mat(0x4a5468, { metalness: 0.6, roughness: 0.3 }));
      for (let i = 0; i < 15; i++) {
        const y = 0.2 + i * 0.146;
        box(0, y, 0.56, 0.88, 0.122, 0.05, mat(i % 4 === 0 ? 0x566278 : 0x2b3448, { metalness: 0.5, roughness: 0.4 }), 0.012);
        for (let j = 0; j < 8; j++) box(-0.36 + j * 0.075, y, 0.588, 0.054, 0.06, 0.012, i % 4 ? 0x0a0e18 : 0x23407c);
        for (let j = 0; j < 3; j++) {
          const color = kind === "cybersecurity" && j === 0 ? 0x9b7bff : rand() > 0.3 ? 0x53b3ff : 0x7dffa8;
          const led = box(0.28 + j * 0.055, y, 0.59, 0.034, 0.038, 0.016, glow(color, 2));
          if (j === 1 && i % 2 === 0) leds.push({ mesh: led, color });
        }
        if (cables && i % 4 === 0)
          for (let j = 0; j < 7; j++) {
            const u = -0.36 + j * 0.075;
            const m = mat([0x2fd3c6, 0x2f86ff, 0xffb52e][j % 3]);
            const sag = 0.1 + rand() * 0.16;
            rod([u, y, 0.6], [u - 0.02, y - sag, 0.7], 0.012, m);
            rod([u - 0.02, y - sag, 0.7], [-0.43, y - sag - 0.12, 0.64], 0.012, m);
          }
      }
      box(0, 0.03, 0.62, 0.9, 0.03, 0.03, glow(0x2f8bff, 2.2));
    });
  }
  function monitor(x, z, y, texture, w = 0.86) {
    box(x, y + 0.015, z, 0.34, 0.03, 0.2, metal, 0.01);
    box(x, y + 0.2, z - 0.02, 0.05, 0.38, 0.04, STEEL);
    box(x, y + 0.42, z + 0.02, w, w * 0.6, 0.045, BLACK, 0.02);
    add(new T.PlaneGeometry(w - 0.05, w * 0.6 - 0.05), x, y + 0.42, z + 0.045, new T.MeshBasicMaterial({ map: screenTexture(texture), toneMapped: false }));
  }
  function chair(x, z, turn) {
    place(x, z, turn, () => {
      cyl(0, 0.28, 0, 0.045, 0.38, STEEL);
      for (let i = 0; i < 5; i++) {
        const a = i * pi * 0.4;
        rod([0, 0.15, 0], [Math.sin(a) * 0.33, 0.09, Math.cos(a) * 0.33], 0.024);
        add(new T.SphereGeometry(0.05, 14, 10), Math.sin(a) * 0.33, 0.05, Math.cos(a) * 0.33, BLACK);
      }
      box(0, 0.5, 0, 0.6, 0.13, 0.56, 0x343d55, 0.06);
      box(0, 0.93, 0.29, 0.56, 0.64, 0.1, 0x343d55, 0.05, [0.16, 0, 0]);
      for (const side of [-1, 1]) {
        rod([side * 0.29, 0.47, 0.05], [side * 0.33, 0.72, 0.05], 0.02);
        box(side * 0.33, 0.73, 0.03, 0.07, 0.045, 0.3, INK, 0.02);
      }
    });
  }
  function plant(x, z, s, y = 0) {
    cyl(x, y + 0.2 * s, z, 0.23 * s, 0.4 * s, CREAM, 0.17 * s);
    cyl(x, y + 0.4 * s, z, 0.21 * s, 0.02, 0x3a271b);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const reach = (0.14 + rand() * 0.36) * s;
      const h = y + (0.6 + rand() * 0.75) * s;
      const tip = [x + Math.sin(a) * reach, h, z + Math.cos(a) * reach];
      rod([x, y + 0.4 * s, z], tip, 0.008 * s, 0x3c6a2c);
      const leaf = add(new T.SphereGeometry(0.13 * s, 12, 8), ...tip, mat([0x3f8f3c, 0x5db04a, 0x2f7a3a][i % 3]), [0.7 * Math.cos(a), a, 0.4]);
      leaf.scale.set(0.62, 0.16, 1.25);
    }
  }
  function mug(x, z, y) {
    cyl(x, y + 0.07, z, 0.06, 0.14, 0xf3efe8, 0.052);
    cyl(x, y + 0.138, z, 0.05, 0.006, 0x4a2a1a);
    add(new T.TorusGeometry(0.04, 0.011, 10, 18), x + 0.066, y + 0.07, z, 0xf3efe8);
  }
  function lamp(x, z, y) {
    cyl(x, y + 0.015, z, 0.1, 0.03, BLACK);
    rod([x, y, z], [x + 0.06, y + 0.42, z - 0.04], 0.016, BLACK);
    rod([x + 0.06, y + 0.42, z - 0.04], [x - 0.16, y + 0.66, z + 0.06], 0.016, BLACK);
    add(new T.ConeGeometry(0.13, 0.17, 28, 1, true), x - 0.2, y + 0.62, z + 0.09, mat(BLACK, { side: T.DoubleSide }), [0.2, 0, 0.45]);
    add(new T.SphereGeometry(0.055, 14, 10), x - 0.215, y + 0.585, z + 0.095, glow(0xffc877, 2.4));
    const light = new T.PointLight(0xffb765, 5, 3.4, 1.7);
    light.position.set(x - 0.24, y + 0.5, z + 0.14);
    parent.add(light);
  }
  function desk(x, z, turn, w, screens, withLamp = true) {
    place(x, z, turn, () => {
      box(0, 0.75, 0, w, 0.07, 0.95, wood, 0.02);
      box(w / 2 - 0.27, 0.37, 0, 0.48, 0.7, 0.84, 0x4d5872, 0.02);
      for (let i = 0; i < 3; i++) box(w / 2 - 0.27, 0.16 + i * 0.22, 0.425, 0.42, 0.19, 0.02, 0x5b6885, 0.008);
      for (const k of [-0.38, 0.38]) box(0.08 - w / 2, 0.36, k, 0.06, 0.72, 0.06);
      screens.forEach((texture, i) => monitor((i - (screens.length - 1) / 2) * 0.92 - 0.1, -0.2, 0.785, texture));
      box(-0.1, 0.8, 0.22, 0.56, 0.026, 0.18, INK, 0.01);
      for (let i = 0; i < 4; i++) box(-0.1, 0.817, 0.16 + i * 0.04, 0.5, 0.008, 0.026, 0x69748e);
      box(0.31, 0.803, 0.23, 0.075, 0.04, 0.115, INK, 0.018);
      mug(w / 2 - 0.2, 0.26, 0.785);
      if (withLamp) lamp(w / 2 - 0.16, -0.28, 0.785);
      plant(0.18 - w / 2, -0.24, 0.3, 0.785);
      chair(-0.12, 0.92, 0.35);
    });
  }

  // Platform, floor and two low walls
  box(0, -0.16, 0, 6.2, 0.3, 4.4, mat(0x2a3244, { roughness: 0.5 }), 0.12);
  box(0, 0.005, 0, 5.96, 0.04, 4.16, mat(0x6b5a55, { roughness: 0.55 }), 0.018);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) box(-2.6 + i * 0.743, 0.028, -1.73 + j * 0.692, 0.725, 0.014, 0.674, mat((i + j) % 2 ? 0x8b7566 : 0x7d6a5f, { roughness: 0.5 }));
  const wall = mat(0x3a4354, { roughness: 0.8 });
  box(0, 0.95, -2.08, 6.02, 1.9, 0.12, wall, 0.04);
  box(-2.98, 0.95, 0, 0.12, 1.9, 4.2, wall, 0.04);
  box(0, 1.93, -2.08, 6.06, 0.05, 0.16, 0x5d6a80, 0.02);
  box(-2.98, 1.93, 0, 0.16, 0.05, 4.24, 0x5d6a80, 0.02);
  box(0, 0.07, -2.0, 5.8, 0.035, 0.03, glow(0x9fb2cf, 0.9));
  box(-2.9, 0.07, 0, 0.03, 0.035, 4, glow(0x9fb2cf, 0.9));

  function wallScreen(x, w, texture) {
    box(x, 1.28, -1.99, w, w * 0.52, 0.06, BLACK, 0.02);
    add(new T.PlaneGeometry(w - 0.08, w * 0.52 - 0.08), x, 1.28, -1.955, new T.MeshBasicMaterial({ map: screenTexture(texture), toneMapped: false }));
  }

  if (kind === "cybersecurity") {
    wallScreen(0.55, 2.1, "soc");
    desk(1.15, -0.5, 0, 2.5, ["soc", "terminal"]);
    rack(-2.2, -1.35);
    plant(-2.35, 1.15, 0.95);
  } else if (kind === "network-engineering") {
    rack(-2.2, -1.35, 0, true);
    rack(-1.02, -1.35, 0, true);
    wallScreen(1.5, 1.7, "network");
    desk(1.45, -0.4, 0, 2.2, ["network"]);
    plant(2.6, 1.4, 0.7);
  } else if (kind === "cloud-administration") {
    for (const x of [-2.25, -1.13, -0.01]) rack(x, -1.35);
    desk(1.75, -0.35, 0, 2, ["cloud"]);
    plant(-2.4, 1.2, 0.9);
  } else if (kind === "linux-administration") {
    rack(-2.2, -1.35);
    desk(0.75, -0.75, 0, 2.7, ["terminal", "terminal"]);
    box(-2.62, 0.4, 0.9, 0.5, 0.8, 1.3, 0x4d5872, 0.02);
    plant(-2.62, 0.6, 0.6, 0.8);
    plant(2.55, 1.3, 0.8);
  } else {
    rack(-2.2, -1.35);
    rack(-1.02, -1.35);
    desk(1.45, -0.6, 0, 2.3, ["windows"]);
    plant(2.6, -1.6, 0.95);
    plant(-2.4, 1.2, 0.8);
  }
  return { root, leds };
}

export function renderRoom(kind, width, height) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  document.body.append(renderer.domElement);

  const scene = new T.Scene();
  scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  const { root, leds } = buildRoom(kind);
  scene.add(root, new T.HemisphereLight(0xdfe6f2, 0x262b36, 1.1));
  const key = new T.DirectionalLight(0xfff0dc, 2.6);
  key.position.set(4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  const rim = new T.DirectionalLight(0xb9c8e0, 1.1);
  rim.position.set(-6, 4, 2);
  const rackLight = new T.PointLight(0x5f9dff, 3, 4, 1.6);
  rackLight.position.set(-1.5, 0.9, 0.1);
  scene.add(key, rim, rackLight);

  const camera = new T.OrthographicCamera();
  camera.position.set(6.4, 6.1, 9);
  camera.lookAt(0, 0.6, 0);
  camera.updateMatrixWorld();
  // Fit the whole room to the picture.
  const seen = new T.Box3();
  const corner = new T.Vector3();
  root.updateWorldMatrix(true, true);
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
      seen.expandByPoint(corner.applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
    }
  });
  const centre = seen.getCenter(new T.Vector3());
  const size = seen.getSize(new T.Vector3());
  const scale = Math.max(size.x / width, size.y / height) * 1.02;
  Object.assign(camera, {
    left: centre.x - (width * scale) / 2,
    right: centre.x + (width * scale) / 2,
    top: centre.y + (height * scale) / 2,
    bottom: centre.y - (height * scale) / 2,
    near: 0.1,
    far: 40,
  });
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);

  // Where the server lights are in the picture, in percent, so the page can make a few of them flash.
  return leds.map(({ mesh, color }) => {
    const p = mesh.getWorldPosition(new T.Vector3()).project(camera);
    return { x: +(50 + p.x * 50).toFixed(2), y: +(50 - p.y * 50).toFixed(2), color: `#${color.toString(16).padStart(6, "0")}` };
  });
}
