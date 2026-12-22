/**
 * The HackLynx office: the owner's office kit (HackLynx-Office-Kit, `office.js`), ported to TypeScript.
 * `createOffice()` builds the whole office from batched three.js geometry and canvas textures, one group
 * per area. The group names (North, East, West, Front*, Divider*) drive the wall cut-aways in `stage.tsx`,
 * so keep them. One unit is one metre, y is up, and the office is centred on the origin: x runs -7..7
 * (west to east) and z -5..5 (north to south). Keep the placement numbers in step with `OFFICE_ASSETS`.
 */

import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Vec = [number, number, number];
type MaterialName = "sky" | "base" | "wood" | "carpet" | "glass" | "metal" | "display" | "glow" | "shadow";

/** The kit's three asset markers, in office (origin-centred) coordinates. */
export const OFFICE_ASSETS: { id: "hr" | "finance" | "server"; label: string; position: Vec }[] = [
  { id: "hr", label: "Personnel files", position: [-5.95, 1.02, -1.57] },
  { id: "finance", label: "Payroll workstation", position: [0.56, 1.16, -2.94] },
  { id: "server", label: "Application servers", position: [5.68, 1.6, -2.81] },
];

/** True when the group `name` stands between the camera and the room: `dir` points from the view target to the camera. */
export function wallHidden(name: string, dir: T.Vector3) {
  return (
    (name === "North" && dir.z < -0.035) ||
    (name === "East" && dir.x > 0.04) ||
    (name === "West" && dir.x < -0.04) ||
    (name.startsWith("Front") && dir.z < 0) ||
    (name.startsWith("Divider") && Math.abs(dir.x) > 0.45)
  );
}

/** Frees every geometry, material and texture the office made. */
export function disposeOffice(office: T.Object3D) {
  const materials = new Set<T.Material>();
  office.traverse((object) => {
    const mesh = object as T.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      materials.add(mesh.material as T.Material);
    }
  });
  materials.forEach((material) => {
    (material as T.MeshStandardMaterial).map?.dispose();
    material.dispose();
  });
}

export function createOffice() {
  const root = new T.Group();
  const V = T.Vector3;
  const pi = Math.PI;
  root.name = "HackLynx";
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function texture(type: "shadow" | "sky" | "display" | "wood" | "carpet") {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d")!;
    if (type === "shadow") {
      const grad = g.createRadialGradient(256, 256, 0, 256, 256, 256);
      grad.addColorStop(0, "#080504bb");
      grad.addColorStop(0.55, "#08050465");
      grad.addColorStop(1, "#08050400");
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
    } else if (type === "sky") {
      const grad = g.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, "#b0c2d4");
      grad.addColorStop(0.54, "#ffe1b7");
      grad.addColorStop(1, "#8c8381");
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
      for (let layer = 0; layer < 3; layer++)
        for (let i = 0; i < 512;) {
          const w = 22 + Math.floor(rand() * 45);
          const h = 66 + layer * 115 + rand() * 145;
          g.fillStyle = ["#bdb6b3", "#a19891", "#716f70"][layer];
          g.fillRect(i, h, w, 512 - h);
          g.fillStyle = "#393c473f";
          g.fillRect(i, h, w * 0.37, 512 - h);
          for (let v = h + 6; v < 512; v += 10)
            for (let u = i + 3; u < i + w - 4; u += 7) {
              g.fillStyle = rand() < 0.18 ? "#ffe6b68a" : "#414b6138";
              g.fillRect(u, v, 4, 6);
            }
          i += w + rand() * 19;
        }
      g.filter = "blur(2px)";
      g.drawImage(c, 0, 0);
      g.filter = "none";
      g.fillStyle = "#ffdfac28";
      g.fillRect(0, 0, 512, 512);
    } else if (type === "display") {
      g.fillStyle = "#102238";
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = "#264665";
      g.fillRect(0, 0, 512, 54);
      for (let i = 0; i < 18; i++) {
        g.fillStyle = i % 3 ? "#4f93c1" : "#8ad9e6";
        g.fillRect(22, 83 + i * 22, 40 + rand() * 120, 6);
        g.fillRect(226 + i * 15, 390, 10, -rand() * 260);
      }
    } else {
      const wood = type === "wood";
      g.fillStyle = wood ? "#e0ac78" : "#999899";
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < (wood ? 3300 : 38000); i++) {
        g.fillStyle = rand() < 0.5 ? (wood ? "#47230c21" : "#24233363") : wood ? "#fff8ed26" : "#fff8ed5c";
        g.fillRect(rand() * 512, rand() * 512, wood ? rand() * 180 : 2.7, wood ? rand() * 1.6 : 9);
      }
      g.strokeStyle = wood ? "#25150926" : "#17162473";
      for (let i = 0; i < 512; i += wood ? 64 : 256) {
        g.strokeRect(0, i, 512, wood ? 64 : 256);
        if (!wood) {
          g.fillStyle = "#15213417";
          g.fillRect(i, i, 256, 256);
        }
        if (!wood) g.strokeRect(i, 0, 256, 512);
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }

  const skyline = texture("sky");
  skyline.repeat.x = 4;
  const standard = (opts: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, ...opts });
  const mats: Record<MaterialName, T.Material> = {
    sky: new T.MeshBasicMaterial({ map: skyline }),
    base: standard(),
    wood: standard({ map: texture("wood") }),
    carpet: standard({ map: texture("carpet") }),
    glass: standard({ color: 0xa8daef, transparent: true, opacity: 0.115, roughness: 0.15, depthWrite: false }),
    metal: standard({ metalness: 0.45, roughness: 0.34 }),
    display: new T.MeshBasicMaterial({ map: texture("display") }),
    glow: new T.MeshBasicMaterial({ vertexColors: true }),
    shadow: new T.MeshBasicMaterial({ map: texture("shadow"), transparent: true, depthWrite: false }),
  };
  let batch: Partial<Record<MaterialName, T.BufferGeometry[]>> = {};
  let frame = new T.Matrix4();

  function local(x: number, z: number, a: number, fn: () => void) {
    const old = frame;
    frame = old.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x, 0, z));
    fn();
    frame = old;
  }
  function add(geo: T.BufferGeometry, x: number, y: number, z: number, col: T.ColorRepresentation, m: MaterialName = "base", rot: Vec = [0, 0, 0]) {
    geo.applyMatrix4(frame.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)).setPosition(x, y, z)));
    const c = new T.Color(col);
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, 3 * i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    (batch[m] ??= []).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function flush(name: string) {
    const group = new T.Group();
    group.name = name;
    root.add(group);
    for (const [m, list] of Object.entries(batch) as [MaterialName, T.BufferGeometry[]][]) {
      const obj = new T.Mesh(mergeGeometries(list), mats[m]);
      obj.name = name + "_" + m;
      obj.castShadow = !["sky", "glass", "glow", "shadow", "display"].includes(m);
      obj.receiveShadow = m !== "shadow" && m !== "sky";
      group.add(obj);
      list.forEach((geo) => geo.dispose());
    }
    batch = {};
  }

  const ink = 0x25272c;
  const black = 0x14181d;
  const steel = 0x919599;
  const cream = 0xe8e1d4;
  const white = 0xffffff;
  const oak = 0xd6c5ae;

  function box(x: number, y: number, z: number, w: number, h: number, d: number, c: T.ColorRepresentation = ink, m: MaterialName = "base", r = 0, rot?: Vec) {
    const geo = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d);
    if (m === "carpet" || (m === "wood" && !r)) {
      // floor finishes tile their texture every two metres
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2, (uv.getY(i) * d) / 2);
    }
    add(geo, x, y, z, c, m, rot);
  }
  function cyl(x: number, y: number, z: number, r: number, h: number, c: T.ColorRepresentation = ink, bot = r, m: MaterialName = "base", rot?: Vec) {
    add(new T.CylinderGeometry(r, bot, h, 16), x, y, z, c, m, rot);
  }
  function rod(a: Vec, b: Vec, r: number, c: T.ColorRepresentation = ink, m: MaterialName = "base") {
    const p = new V(...a);
    const q = new V(...b);
    const v = q.clone().sub(p);
    const [mx, my, mz] = p.lerp(q, 0.5).toArray();
    add(new T.CylinderGeometry(r, r, v.length(), 8).applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), v.normalize())), mx, my, mz, c, m);
  }
  function shade(x: number, z: number, w: number, d: number, y = 0.009) {
    add(new T.PlaneGeometry(w, d), x, y, z, white, "shadow", [-pi / 2, 0, 0]);
  }
  function plant(x: number, z: number, s = 1, y = 0, pot: number = cream) {
    local(x, z, 0, () => {
      shade(0, 0, s * 1.25, s * 1.25, y + 0.017);
      cyl(0, y + 0.24 * s, 0, 0.255 * s, 0.48 * s, pot, 0.186 * s);
      cyl(0, y + 0.48 * s, 0, 0.24 * s, 0.012, 0x38261a);
      for (let i = 0; i < 25; i++) {
        const a = i * 2.4;
        const l = (0.25 + rand() * 0.4) * s;
        const h = y + (0.69 + rand() * 0.8) * s;
        const pt = (d: number, b: number): Vec => [Math.sin(a) * l * d, h + b * s, Math.cos(a) * l * d];
        rod([0, y + 0.48 * s, 0], pt(0.38, 0), 0.009 * s, 0x446421);
        const verts: number[] = [];
        const idx: number[] = [];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const w = Math.sin(t * pi) * s * 0.105;
          const [u, v, b] = pt(0.38 + t * 0.76, 0.25 * Math.sin(t * pi * 0.88) - t * 0.085);
          for (const j of [-1, 0, 1]) verts.push(u + j * w * Math.cos(a), v + Math.abs(j) * w * 0.38, b - j * w * Math.sin(a));
          if (k) for (let j = k * 3; j < k * 3 + 2; j++) idx.push(j - 3, j, j + 1, j - 3, j + 1, j - 2, j + 1, j, j - 3, j - 2, j + 1, j - 3);
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
        geo.setIndex(idx);
        geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((verts.length / 3) * 2), 2));
        geo.computeVertexNormals();
        for (let j = 0; j < geo.attributes.normal.count; j++) geo.attributes.normal.setXYZ(j, 0, 1, 0);
        add(geo, 0, 0, 0, [0x416320, 0x63862c, 0x91a83b, 0x345822][i % 4]);
      }
    });
  }

  // Shell and floor finishes
  box(0, -0.17, 0, 14.32, 0.32, 10.32, 0x35353b, "base", 0.055);
  box(0, -0.03, 0, 14.18, 0.06, 10.18, 0xc2c6cf, "carpet");
  box(-1.78, -0.009, -2.98, 10.44, 0.03, 4.03, 0xb1acaa, "wood");
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) box(3.84 + i * 0.7, -0.01, -4.65 + j * 0.67, 0.69, 0.035, 0.66, 0x828891);
  flush("Floor");

  function facade(len: number) {
    for (let i = 0.5 - len / 2; i < len / 2; i++) shade(i, 0, 2.5, 0.78, 0.013);
    box(0, 0.32, 0, len, 0.64, 0.16, cream);
    box(0, 2.91, 0, len, 0.22, 0.16, cream);
    box(0, 3.04, 0, len + 0.02, 0.052, 0.19, ink);
    box(0, 1.69, 0, len, 2.22, 0.036, white, "sky");
    for (const y of [0.62, 2.8]) box(0, y, 0, len, 0.064, 0.16, ink);
    for (let x = -len / 2; x <= len / 2; x += 1) box(x, 1.7, 0, 0.055, 2.25, 0.1, ink);
    for (const x of [-len / 2, 0, len / 2]) box(x, 1.5, 0, 0.23, 3, 0.22, cream);
    box(0, 0.07, 0, len, 0.14, 0.2, ink);
  }
  local(0, -5, 0, () => facade(14));
  flush("North");
  for (const side of [-1, 1]) {
    local(side * 7, 0, pi / 2, () => facade(10));
    flush(side < 0 ? "West" : "East");
  }

  function partition(len: number, door = false) {
    const end = len / 2 - (door ? 1.06 : 0);
    const start = -len / 2;
    box((start + end) / 2, 1.37, 0, end - start, 2.74, 0.026, white, "glass");
    for (const y of [0.04, 2.72]) box(0, y === 0.04 ? y : 2.72, 0, len, 0.075, 0.075, ink);
    const count = Math.ceil((end - start) / 1.4);
    for (let i = 0; i <= count; i++) box(start + ((end - start) * i) / count, 1.38, 0, 0.045, 2.74, 0.065, ink);
    if (door) {
      box(len / 2, 1.38, 0, 0.065, 2.74, 0.065, ink);
      local(len / 2, 0, -0.88, () => {
        box(-0.51, 1.34, 0, 1, 2.63, 0.03, white, "glass");
        for (const x of [0, -1]) box(x, 1.34, 0, 0.04, 2.66, 0.05, ink);
        for (const y of [0.04, 2.65]) box(-0.5, y, 0, 1, 0.04, 0.05, ink);
        cyl(-0.9, 1.05, 0.06, 0.017, 0.55, steel);
      });
    }
  }
  for (const x of [-2.4, 3.5]) {
    local(x, -3, pi / 2, () => partition(4));
    flush("Divider" + x);
  }
  for (const [x, w] of [
    [-4.7, 4.6],
    [0.55, 5.9],
    [5.25, 3.5],
  ]) {
    local(x, -1, 0, () => partition(w, true));
    flush("Front" + x);
  }

  function chair(x: number, z: number, a = 0) {
    local(x, z, a, () => {
      shade(0, 0, 1.18, 1.18);
      cyl(0, 0.28, 0, 0.045, 0.37, steel, 0.053, "metal");
      for (let i = 0; i < 5; i++)
        local(0, 0, i * pi * 0.4, () => {
          rod([0, 0.18, 0], [0, 0.088, 0.32], 0.024);
          cyl(0, 0.055, 0.32, 0.05, 0.064, ink, 0.05, "base", [0, 0, pi / 2]);
        });
      box(0, 0.485, 0, 0.575, 0.12, 0.54, 0x38393b, "base", 0.055);
      for (const d of [-1, 1]) {
        rod([d * 0.26, 0.43, 0], [d * 0.31, 0.69, 0], 0.021);
        box(d * 0.31, 0.701, 0, 0.065, 0.04, 0.263, ink, "base", 0.018);
        rod([d * 0.22, 0.46, 0.2], [d * 0.252, 1.106, 0.35], 0.022);
      }
      box(0, 0.855, 0.298, 0.517, 0.565, 0.073, 0x303237, "base", 0.035, [0.2, 0, 0]);
      for (let i = 0; i < 13; i++) box(0, 0.639 + i * 0.034, 0.29 + i * 0.0069, 0.46, 0.009, 0.012, 0x494949);
      box(0, 0.72, 0.316, 0.44, 0.068, 0.037, black, "base", 0.016);
    });
  }
  function monitor(x: number, z: number, y = 0.78) {
    box(x, y + 0.018, z, 0.33, 0.03, 0.2, ink, "metal", 0.014);
    box(x, y + 0.2, z, 0.056, 0.37, 0.045, steel, "metal");
    box(x, y + 0.37, z + 0.025, 0.74, 0.44, 0.049, black, "base", 0.023);
    box(x, y + 0.374, z + 0.051, 0.705, 0.397, 0.007, white, "display");
    box(x + 0.28, y + 0.164, z + 0.052, 0.016, 0.004, 0.004, 0x71dcff, "glow");
  }
  function keyboard(x: number, z: number, y = 0.78) {
    box(x, y + 0.017, z, 0.49, 0.028, 0.165, ink, "base", 0.012);
    for (let i = 0; i < 5; i++) box(x, y + 0.034, z + 0.03 * (i - 2), 0.454, 0.006, 0.019, 0x535459);
    box(x + 0.37, y + 0.023, z, 0.072, 0.043, 0.116, 0x383837, "base", 0.021);
  }
  function mug(x: number, z: number, y = 0.78) {
    cyl(x, y + 0.068, z, 0.06, 0.136, cream, 0.047);
    cyl(x, y + 0.137, z, 0.051, 0.003, 0x462518);
    add(new T.TorusGeometry(0.038, 0.009, 6, 12), x + 0.055, y + 0.072, z, cream);
  }
  function desk(x: number, z: number, w = 2.5, a = 0, dual = false) {
    local(x, z, a, () => {
      shade(0, 0, w * 1.64, 2.32, 0.015);
      box(0, 0.745, 0, w, 0.07, 0.94, oak, "wood", 0.024);
      for (const s of [-1, 1]) {
        const p = s * (w / 2 - 0.099);
        for (const k of [-0.36, 0.36]) box(p, 0.355, k, 0.055, 0.71, 0.055, ink);
        box(p, 0.04, 0, 0.059, 0.058, 0.78, ink);
      }
      box(0, 0.565, -0.35, w - 0.21, 0.264, 0.034, ink);
      if (dual) {
        monitor(-0.4, -0.21);
        monitor(0.4, -0.21);
      } else monitor(0, -0.21);
      keyboard(0, 0.234);
      mug(w / 2 - 0.16, 0.19);
      box(0.26 - w / 2, 0.8, 0.142, 0.264, 0.036, 0.34, rand() > 0.5 ? 0x354555 : 0xad6940, "base", 0.009, [0, 0.12, 0]);
      box(0.26 - w / 2, 0.82, 0.142, 0.24, 0.008, 0.32, cream, "base", 0, [0, 0.12, 0]);
      rod([0.25 - w / 2, 0.833, 0.1], [0.31 - w / 2, 0.833, 0.24], 0.009);
      chair(0, 0.95, (rand() - 0.5) * 0.48);
    });
  }
  function cabinet(x: number, z: number, w: number, c: number) {
    shade(x, z, w * 1.6, 1.45);
    box(x, 0.52, z, w, 0.98, 0.64, c, "base", 0.026);
    for (let i = 0; i < 3; i++) {
      box(x, 0.21 + i * 0.315, z + 0.327, w - 0.04, 0.3, 0.024, c);
      box(x, 0.284 + i * 0.315, z + 0.353, 0.33, 0.03, 0.042, steel, "metal");
      box(x, 0.2 + i * 0.315, z + 0.346, 0.174, 0.064, 0.007, cream);
    }
    for (let i = 0; i < 6; i++) {
      const u = x - w / 2 + 0.12 + i * 0.083;
      box(u, 1.2, z, 0.075, 0.38, 0.26, [ink, 0x725542, cream][i % 3]);
      box(u, 1.23, z + 0.133, 0.049, 0.095, 0.005, 0xafafa4);
    }
  }

  for (const x of [-4.63, 0.54]) {
    box(x, 1.47, -4.84, 2.62, 2.94, 0.12, 0xa48673, "wood");
    for (let i = -9; i <= 9; i++) box(x + i * 0.135, 1.47, -4.77, 0.014, 2.94, 0.02, 0x694632);
    box(x, 1.97, -4.72, 1.54, 0.88, 0.065, ink);
    box(x, 1.97, -4.68, 1.49, 0.83, 0.026, cream);
    box(x, 1.97, -4.66, 1.27, 0.63, 0.013, 0xa4afa9);
    cyl(x + 0.25, 2.042, -4.644, 0.185, 0.01, 0xeab479, 0.185, "base", [pi / 2, 0, 0]);
    box(x, 1.83, -4.637, 1.27, 0.33, 0.012, 0x405460);
    box(x, 2.83, -4.7, 2.51, 0.028, 0.042, 0xffdaa5, "glow");
  }
  cabinet(-5.95, -1.58, 1.54, 0x5b5c5e);
  desk(-4.36, -3.14, 2.51, -0.09);
  desk(0.56, -2.94, 3.3, 0, true);
  plant(-6.39, -4.28);
  plant(-1.79, -4.23, 1.14);
  plant(2.78, -4.28);
  plant(-5.48, -1.58, 0.347, 1.01);
  plant(-0.77, -3.14, 0.29, 0.78);
  flush("PrivateOffices");

  for (const x of [4.47, 5.7]) {
    shade(x, -3.34, 2.4, 2.8);
    box(x, 1.2, -3.44, 1.06, 2.4, 1.24, black, "metal", 0.033);
    for (const k of [-1, 1]) box(x + k * 0.49, 1.2, -2.797, 0.055, 2.4, 0.064, 0x44464c, "metal");
    for (let i = 0; i < 16; i++) {
      const y = 0.16 + i * 0.137;
      box(x, y, -2.794, 0.88, 0.119, 0.074, i % 4 === 0 ? 0x545d67 : 0x2c343e, "metal");
      for (let j = 0; j < 9; j++) box(x - 0.365 + j * 0.077, y, -2.75, 0.057, 0.061, 0.018, i % 4 ? black : 0x263857);
      for (let j = 0; j < 3; j++) box(x + 0.315 + j * 0.03, y, -2.745, 0.016, 0.024, 0.018, rand() > 0.28 ? 0x62caff : 0x9be960, "glow");
      if (i % 4 === 0)
        for (let j = 0; j < 5; j++) {
          const u = x - 0.364 + j * 0.078;
          rod([u, y, -2.74], [u - 0.07, y - 0.135, -2.66], 0.011, 0x2882ed);
          rod([u - 0.07, y - 0.135, -2.66], [x - 0.435, y - 0.19, -2.73], 0.011, 0x2861d4);
        }
    }
    for (let i = 0; i < 12; i++) box(x, 2.406, -3.88 + i * 0.076, 0.74, 0.012, 0.035, 0x32363c);
  }
  flush("ServerRacks");

  for (const u of [0.11, 3.94]) {
    for (const d of [-0.818, 0.818]) {
      desk(u + d, 1.62, 1.627, pi);
      desk(u + d, 2.57, 1.627);
    }
    box(u, 1.01, 2.095, 3.26, 0.58, 0.048, 0xbcb9ad);
    box(u, 1.01, 2.095, 0.036, 0.58, 1.89, cream);
    box(u, 1.31, 2.095, 3.26, 0.025, 0.055, cream);
  }
  box(2.025, 0.38, 2.095, 0.54, 0.76, 1.88, oak, "wood");
  for (let i = 0; i < 5; i++) plant(2.025, 1.39 + i * 0.35, 0.5, 0.742);
  plant(6.35, 4.33, 1.12);
  plant(6.44, -0.22, 0.91);
  flush("Workstations");

  // Curved reception desk and lounge
  shade(-4.58, 1.42, 5.1, 2.06);
  box(-4.58, 0.506, 1.42, 3.02, 0.99, 0.864, 0x694732, "base", 0.205);
  box(-4.58, 1.012, 1.42, 3.09, 0.069, 0.919, oak, "wood", 0.034);
  for (let i = 0; i < 43; i++) box(-5.87 + i * 0.0615, 0.55, 1.861, 0.037, 0.83, 0.026, 0xae784c);
  box(-4.58, 0.101, 1.871, 2.62, 0.036, 0.023, 0xffc573, "glow");
  local(-4.58, 1.42, pi, () => {
    monitor(0, 0, 1.047);
    keyboard(0, 0.271, 1.047);
    chair(0, 0.88);
  });
  plant(-3.46, 1.44, 0.37, 1.048);
  plant(-6.42, 0.03, 0.95);
  box(-4.38, 0.024, 3.608, 4.04, 0.035, 2.49, 0x837b72, "carpet");
  local(-4.87, 4.158, 0, () => {
    shade(0, 0, 3.8, 1.58, 0.046);
    box(0, 0.254, 0, 2.65, 0.36, 0.94, 0xb6a18a, "base", 0.096);
    box(0, 0.578, 0.369, 2.64, 0.73, 0.24, 0xc8b6a3, "base", 0.105);
    for (const d of [-1, 1]) {
      box(d * 0.545, 0.454, -0.091, 1.077, 0.234, 0.742, 0xeadac6, "base", 0.096);
      box(d * 0.542, 0.736, 0.184, 1.074, 0.52, 0.23, 0xe3d0b8, "base", 0.092, [-0.16, 0, 0]);
      box(d * 1.2, 0.483, 0, 0.264, 0.553, 0.94, 0xc1ac96, "base", 0.087);
      box(d * 0.934, 0.76, -0.071, 0.376, 0.39, 0.16, d === 1 ? 0x995e39 : 0x626858, "base", 0.079, [-0.21, 0, d * 0.25]);
    }
  });
  shade(-4.72, 2.98, 1.84, 1.49, 0.047);
  cyl(-4.72, 0.25, 2.98, 0.27, 0.41, ink, 0.35);
  cyl(-4.72, 0.48, 2.98, 0.516, 0.058, oak, 0.516, "wood");
  mug(-4.58, 3.06, 0.509);
  plant(-4.88, 2.91, 0.254, 0.51);
  plant(-6.59, 3.08, 0.827);
  plant(-2.79, 4.19, 0.974);
  flush("Reception");
  return root;
}
