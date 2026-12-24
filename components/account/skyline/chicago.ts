import { BoxGeometry, Group, Mesh, MeshBasicMaterial, TorusGeometry } from "three";
import type { Kit } from "./kit";

/** Most towers stand on this line, behind the low buildings on the waterfront. */
const Z = -20;

/** Chicago, seen from Lake Michigan. Returns the Navy Pier wheel, which turns. */
export function chicago(kit: Kit) {
  const { p, chance, pick, tower, face, bar, pole, solid, hull } = kit;
  {
    // Willis Tower: bundled black tubes and two white antennas
    const x = 222;
    tower(x, Z, 10.8, 9, -1, 22, "#16243f", 0.24);
    tower(x - 1.8, Z, 7.2, 9.2, 22, 31, "#182846", 0.24);
    tower(x - 1.8, Z, 3.8, 8, 31, 43, "#1b2c4d", 0.24);
    for (const y of [13, 30, 42.4]) p("box", "matte", y < 31 ? (y < 22 ? x : x - 1.8) : x - 1.8, y, Z, y < 22 ? 11 : y < 31 ? 7.4 : 4, 0.9, 9.4, "#0d1628");
    for (const e of [-1, 1]) {
      pole(x - 1.8 + e * 1.1, 43, 51, Z, 0.34, "#c3d3ef");
      pole(x - 1.8 + e * 1.1, 51, 54, Z, 0.14, "#c3d3ef");
    }
  }
  {
    // 311 South Wacker: the lit round crown
    const x = 235.5;
    tower(x, Z, 8, 7.5, -1, 25, "#263c67", 0.2);
    tower(x, Z, 6, 6.5, 25, 29.5, "#2c4575", 0.2);
    p("cyl", "lit", x, 31.2, Z, 4.2, 3.4, 4.2, "#a9c6f5");
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      pole(x + Math.cos(a) * 2.2, 29.5, 33.2, Z + Math.sin(a) * 2.2, 0.36, "#2c4575");
    }
    p("cyl", "matte", x, 33.1, Z, 4.7, 0.4, 4.7, "#2c4575");
  }
  {
    // Crain Communications Building: the sliced diamond
    const x = 248,
      w = 4.4;
    hull(
      [
        [x - w, -1, -16.5],
        [x + w, -1, -16.5],
        [x - w, -1, -23],
        [x + w, -1, -23],
        [x - w, 15, -16.4],
        [x + w, 15, -16.4],
        [x - w, 20, -23],
        [x + w, 20, -23],
        [x, 26, -22],
      ],
      "#4a6aa3",
      x,
    );
    face(x, -16.5, 8.8, -1, 14.6, 0.24);
    bar(x - w, 15, x, 25.6, -16.6, 0.01, "#8fb4ef");
    bar(x, 15.2, x, 24.6, -17.2, 0.02, "#8fb4ef");
  }
  {
    // Two Prudential Plaza: stacked chevrons and a needle
    const x = 258;
    tower(x, Z, 7, 7, -1, 26, "#2a4270", 0.2);
    tower(x, Z, 5, 7.4, 26, 29, "#2f4a7c", 0.2);
    p("pyr", "matte", x, 32, Z, 5, 6, 5, "#54719f");
    pole(x, 34, 40, Z, 0.24, "#c3d3ef");
    for (let i = 0; i < 4; i++) {
      bar(x - 2.2 + i * 0.45, 27 + i * 1.2, x, 28.4 + i * 1.2, Z + 3.9, 0.12, "#8fb4ef");
      bar(x + 2.2 - i * 0.45, 27 + i * 1.2, x, 28.4 + i * 1.2, Z + 3.9, 0.12, "#8fb4ef");
    }
  }
  {
    // Aon Center: the tall white slab
    const x = 268.5;
    p("box", "matte", x, 17.5, Z, 8, 37, 8, "#5573a8");
    for (let i = 0; i <= 10; i++) p("box", "matte", x - 4 + i * 0.8, 17.5, Z + 4.04, 0.22, 37, 0.12, "#7d9acb");
    face(x, Z + 4.02, 8, -1, 35.6, 0.16, ["#dbe7ff"], "#3f5b8d", 0.8, 1.35);
    p("box", "matte", x, 35.6, Z, 8.1, 0.8, 8.1, "#33496f");
  }
  {
    // St. Regis: three waving stems
    const x = 280.5;
    [
      [-3.5, 26],
      [0, 32],
      [3.5, 38.5],
    ].forEach(([dx, h], i) => {
      for (let y = 0; y < h; y += 2.75) {
        const q = Math.sin(y * 0.38 + i) * 0.32,
          H = Math.min(2.75, h - y);
        p("box", "matte", x + dx, y + H / 2, Z, 3.3 + q, H, 6.6 + q, i % 2 ? "#3a5a94" : "#345086");
        p("box", "matte", x + dx, y + H, Z, 3.5, 0.14, 6.9, "#54719f");
      }
      face(x + dx, Z + 3.5, 3, -1, h, 0.22, ["#dbe7ff", "#a9c6f5"], "#29406c", 0.9, 1.35);
    });
  }
  {
    // Trump Tower: curved setbacks and a spire
    const x = 293.5;
    tower(x, Z, 10.4, 7, -1, 15, "#40609a", 0.18);
    tower(x - 1, Z, 8, 7.2, 15, 25, "#4567a3", 0.18);
    tower(x - 1.8, Z, 5.8, 6.8, 25, 35.5, "#4b6fae", 0.18);
    p("cyl", "matte", x - 1.8, 36.3, Z, 3.6, 1.8, 3.6, "#54719f");
    pole(x - 1.8, 37, 47, Z, 0.3, "#c3d3ef");
  }
  for (const x of [303, 310]) {
    // Marina City: the corn cobs
    const z = -3.5,
      h = 17.5;
    p("cyl", "matte", x, h / 2, z, 4.4, h, 4.4, "#1b2c4d");
    for (let y = 5; y < h; y += 0.95) {
      p("cyl", "matte", x, y, z, 5.4, 0.3, 5.4, "#4a6290");
      for (let i = 0; i < 9; i++)
        if (chance() < 0.4) {
          const a = (i / 9) * Math.PI;
          p("box", "lit", x + Math.cos(a) * 2.3, y + 0.45, z + Math.sin(a) * 2.3, 0.42, 0.42, 0.3, pick(["#dbe7ff", "#a9c6f5"]));
        }
    }
    for (let y = 1; y < 5; y += 0.8) p("cyl", "matte", x, y, z, 5, 0.25, 5, "#33496f");
    p("cyl", "matte", x, h + 0.8, z, 1.8, 1.8, 1.8, "#33496f");
  }
  {
    // 875 North Michigan (John Hancock Center): tapered, X-braced, two antennas
    const x = 326,
      h = 36,
      wb = 11,
      wt = 6.8,
      zf = Z + 4,
      W = (y: number) => wb + ((wt - wb) * y) / h;
    hull(
      [
        [x - wb / 2, -1, zf],
        [x + wb / 2, -1, zf],
        [x - wb / 2, -1, zf - 8],
        [x + wb / 2, -1, zf - 8],
        [x - wt / 2, h, zf],
        [x + wt / 2, h, zf],
        [x - wt / 2, h, zf - 5],
        [x + wt / 2, h, zf - 5],
      ],
      "#1a2a4a",
      x,
    );
    for (let y = 0.6; y < h - 2.6; y += 1.35) face(x, zf, W(y + 1) - 0.5, y, y + 1.35, 0.22, ["#dbe7ff", "#a9c6f5"], "#263a61");
    for (let i = 0; i < 5; i++) {
      const a = i * 6.9,
        b = a + 6.9;
      bar(x - W(a) / 2, a, x + W(b) / 2, b, zf + 0.12, 0.3, "#5b7ab0", "matte");
      bar(x + W(a) / 2, a, x - W(b) / 2, b, zf + 0.12, 0.3, "#5b7ab0", "matte");
      p("box", "matte", x, b, zf + 0.1, W(b), 0.3, 0.2, "#5b7ab0");
    }
    p("box", "lit", x, h - 0.7, zf + 0.05, wt, 1, 0.12, "#dbe7ff");
    for (const e of [-1, 1]) {
      pole(x + e * 1.9, h, h + 8, Z + 1, 0.4, "#c3d3ef");
      pole(x + e * 1.9, h + 8, h + 11, Z + 1, 0.16, "#c3d3ef");
    }
  }
  {
    // Lake Point Tower
    const x = 339;
    for (const [dx, dz] of [
      [-1.5, 1],
      [1.5, 1],
      [0, -1.4],
    ])
      p("cyl", "matte", x + dx, 11, Z + dz, 3.6, 24, 3.6, "#1f3157");
    face(x, Z + 2.75, 3.4, -1, 22.6, 0.24);
  }
  const wheel = new Group();
  {
    // Navy Pier and its wheel
    const x = 322,
      z = 9,
      Y = 10.2,
      q = 6.6;
    p("box", "matte", x, 0.35, z, 52, 1.4, 5, "#1b2a47");
    p("box", "lit", x, 1.02, z + 2.52, 52, 0.1, 0.06, "#8fb4ef");
    for (let i = 0; i < 4; i++) {
      const X = x + 7 + i * 4.6;
      p("box", "matte", X, 2.1, z, 4.4, 2.4, 3.4, "#22365c");
      face(X, z + 1.7, 4.4, 0.8, 3.1, 0.5);
    }
    p("box", "matte", x - 18, 2.4, z, 7, 3, 3.6, "#22365c");
    p("pyr", "matte", x - 18, 4.6, z, 7.2, 1.6, 3.8, "#33496f");
    const mt = new MeshBasicMaterial({ color: "#8fb4ef" }),
      dm = new MeshBasicMaterial({ color: "#5f7fb5" });
    for (const e of [-0.6, 0.6]) {
      const t = new Mesh(new TorusGeometry(q, 0.11, 6, 64), mt);
      t.position.z = e;
      wheel.add(t);
      const u = new Mesh(new TorusGeometry(q * 0.86, 0.07, 6, 64), dm);
      u.position.z = e;
      wheel.add(u);
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2,
        s1 = new Mesh(new BoxGeometry(q, 0.06, 0.06), dm);
      s1.position.set((Math.cos(a) * q) / 2, (Math.sin(a) * q) / 2, 0);
      s1.rotation.z = a;
      wheel.add(s1);
      const c = new Mesh(new BoxGeometry(0.75, 0.85, 1.1), new MeshBasicMaterial({ color: "#dbe7ff" }));
      c.position.set(Math.cos(a) * q, Math.sin(a) * q, 0);
      c.userData.level = true;
      wheel.add(c);
    }
    wheel.position.set(x - 3, Y, z);
    solid(wheel, x - 3);
    for (const e of [-1, 1]) {
      bar(x - 3 + e * 3.4, 1, x - 3, Y, z + 1.1, 0.3, "#c3d3ef", "matte");
    }
  }
  return wheel;
}
