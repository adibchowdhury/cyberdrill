import { CatmullRomCurve3, CylinderGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, TubeGeometry, Vector3 } from "three";
import type { Kit } from "./kit";

/** Dallas, seen from across the Trinity River. */
export function dallas(kit: Kit) {
  const { p, chance, tower, face, bar, vault, solid, hull } = kit;
  {
    // Bank of America Plaza: the tallest, stepped crown, outlined in light
    const x = 66.5,
      z = -20,
      W0 = 9.5;
    tower(x, z, W0, W0, -1, 35, "#1d3055", 0.2);
    tower(x, z, W0 - 2, W0 + 1.2, -1, 37.4, "#21365e", 0.2);
    tower(x, z, W0 - 4.2, W0 - 2, 37, 39.6, "#263d69", 0.1);
    p("box", "matte", x, 40.2, z, W0 - 6, 1.4, W0 - 6, "#2f4877");
    const f = z + W0 / 2 + 0.75;
    for (const e of [-1, 1]) {
      bar(x + e * (W0 / 2 - 1), -1, x + e * (W0 / 2 - 1), 37.4, f, 0.16, "#a9c6f5");
      bar(x + (e * W0) / 2, -1, x + (e * W0) / 2, 35, z + W0 / 2 + 0.05, 0.16, "#a9c6f5");
      bar(x + e * (W0 / 2 - 2.1), 37.4, x + e * (W0 / 2 - 2.1), 39.6, f - 1.6, 0.14, "#a9c6f5");
    }
    bar(x - W0 / 2 + 1, 37.4, x + W0 / 2 - 1, 37.4, f, 0.16, "#a9c6f5");
    bar(x - W0 / 2 + 2.1, 39.6, x + W0 / 2 - 2.1, 39.6, f - 1.6, 0.14, "#a9c6f5");
  }
  {
    // Renaissance Tower: the lit double X and the rooftop spires
    const x = 53.8,
      z = -20,
      w = 9,
      h = 33;
    tower(x, z, w, 9, -1, h, "#263c67", 0.12);
    const f = z + 4.6;
    for (const [a, b] of [
      [3, 17.5],
      [17.5, 32],
    ]) {
      bar(x - w / 2 + 0.3, a, x + w / 2 - 0.3, b, f, 0.2, "#8fb4ef");
      bar(x + w / 2 - 0.3, a, x - w / 2 + 0.3, b, f, 0.2, "#8fb4ef");
    }
    p("pyr", "matte", x, h + 1.5, z, 6, 3, 6, "#2f4877");
    p("cyl", "matte", x, h + 4.6, z, 0.34, 7, 0.34, "#7f9fd2");
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        p("cyl", "matte", x + a * 3.6, h + 1.8, z + b * 3.6, 0.24, 3.6, 0.24, "#7f9fd2");
      }
    p("ball", "lit", x, h + 8.2, z, 0.4, 0.4, 0.4, "#dbe7ff");
  }
  {
    // Comerica Bank Tower: stacked arched roofs
    const x = 78.5,
      z = -24;
    tower(x, z, 9, 8, -1, 25, "#2a4270", 0.18);
    vault(x, z, 9, 8, 25, "#2a4270");
    tower(x, z, 6, 9.4, 24, 31, "#304a7b", 0.18);
    vault(x, z, 6, 9.4, 31, "#304a7b");
    for (const [y0, q, f] of [
      [25, 9, 4.05],
      [31, 6, 4.75],
    ])
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI,
          b = ((i + 1) / 14) * Math.PI,
          m = q / 2 - 0.12;
        if (y0 < 30 && Math.sin((a + b) / 2) > 0.76) continue;
        bar(x + Math.cos(a) * m, y0 + Math.sin(a) * m, x + Math.cos(b) * m, y0 + Math.sin(b) * m, z + f, 0.16, "#7f9fd2");
      }
  }
  {
    // Chase Tower: curved shoulders with a notch down the middle
    const x = 29,
      z = -22;
    tower(x, z, 8.4, 8, -1, 26, "#2b4371", 0.22);
    vault(x, z, 8.4, 8, 26, "#2b4371");
    p("box", "matte", x, 18, z + 4.05, 1.1, 25, 0.3, "#14213b");
    p("box", "matte", x, 29.6, z, 1.1, 1.6, 8.3, "#14213b");
  }
  {
    // Fountain Place: the green glass prism, here in blue
    const x = 41,
      z = -20,
      w = 4.6;
    const f = (a: number, b: number, c: number): [number, number, number] => [x + a, b, z + c];
    hull([f(-w, -1, 4), f(w, -1, 4), f(-w, -1, -4), f(w, -1, -4), f(-w, 19, 4), f(w, 9, 4), f(-w, 19, -4), f(w, 22, -4), f(-1.6, 31, 0.6), f(1.2, 31, -2.4)], "#3f5f96", x);
    for (let y = 2; y < 8; y += 1.5) for (let i = 0; i < 7; i++) if (chance() < 0.3) p("box", "lit", x - 3.6 + i * 1.2, y, z + 4.03, 0.6, 0.6, 0.06, "#a9c6f5");
  }
  {
    // Trammell Crow Center: a pyramid roof
    const x = 90,
      z = -23;
    tower(x, z, 7.6, 7.6, -1, 23, "#273e6a", 0.2);
    tower(x, z, 6, 8.4, -1, 25, "#2c4575", 0.2);
    p("pyr", "matte", x, 27.4, z, 6.4, 4.8, 6.4, "#4a6796");
  }
  {
    // Energy Plaza: three stepped fins
    const x = 99.5,
      z = -26;
    tower(x - 2.6, z, 3, 7, -1, 17, "#2a4270", 0.2);
    tower(x, z, 3, 8, -1, 24, "#304a7b", 0.2);
    tower(x + 2.6, z, 3, 7, -1, 20.5, "#2a4270", 0.2);
  }
  {
    // Omni Hotel: a wide slab with bands of light
    const x = 84,
      z = -6;
    p("box", "matte", x, 5.5, z, 13, 13, 4, "#182846");
    for (let y = 1.2; y < 11.8; y += 1.05) p("box", "lit", x, y, z + 2.03, 12.6, 0.11, 0.06, y % 2 < 1 ? "#6f93cf" : "#4d6fa9");
  }
  {
    // Hyatt Regency: stepped glass blocks beside the tower
    const z = -3.5;
    [
      [42.5, 7],
      [46, 10],
      [49.4, 8.4],
      [52.6, 5.6],
    ].forEach(([x, h], i) => {
      p("box", "matte", x, h / 2 - 0.5, z - (i % 2) * 0.8, 3.5, h + 1, 5, "#1b2c4d");
      face(x, z - (i % 2) * 0.8 + 2.5, 3.5, 0.6, h, 0.34, ["#dbe7ff", "#a9c6f5"], "#263a61", 0.95, 1.15);
    });
  }
  {
    // Reunion Tower: the ball
    const x = 25.5,
      z = -1.5,
      Y = 22;
    for (const [a, b] of [
      [-1, 0.6],
      [1, 0.6],
      [0, -1.1],
    ])
      p("cyl", "matte", x + a, 9, z + b, 0.62, 20, 0.62, "#33496f");
    p("cyl", "matte", x, 9, z, 1.3, 20, 1.3, "#1b2c4d");
    p("cyl", "matte", x, 19.2, z, 4.4, 0.35, 4.4, "#33496f");
    p("ball", "matte", x, Y, z, 6.4, 6.4, 6.4, "#1d3055");
    p("cyl", "matte", x, Y + 0.2, z, 5.4, 1.5, 5.4, "#263d69");
    const n = 190;
    for (let i = 0; i < n; i++) {
      const t = Math.acos(1 - (2 * (i + 0.5)) / n),
        f = Math.PI * (1 + Math.sqrt(5)) * i,
        rr0 = 3.36;
      const v = [Math.sin(t) * Math.cos(f) * rr0, Math.cos(t) * rr0, Math.sin(t) * Math.sin(f) * rr0];
      if (v[2] > -1.5) p("ball", "lit", x + v[0], Y + v[1], z + v[2], 0.21, 0.21, 0.21, "#dbe7ff");
    }
  }
  {
    // Margaret Hunt Hill Bridge: the white arch and its fan of cables
    const X0 = 152,
      z = 9,
      wh = "#c3d3ef",
      H0 = 25;
    p("box", "matte", X0, 3.1, z, 76, 0.7, 3.2, "#4a6290");
    p("box", "lit", X0, 3.55, z + 1.62, 76, 0.1, 0.06, "#8fb4ef");
    for (let x = -34; x <= 34; x += 17) p("box", "matte", X0 + x, 1, z, 1, 4, 2.4, "#33496f");
    const pts = [];
    const A = 1.02;
    for (let i = 0; i <= 48; i++) {
      const t = (i / 48) * Math.PI,
        u = -Math.cos(t) * 9.5,
        y = -1 + Math.pow(Math.sin(t), 0.8) * (H0 + 1);
      pts.push(new Vector3(X0 + u * Math.cos(A), y, z + u * Math.sin(A)));
    }
    const cv = new CatmullRomCurve3(pts);
    solid(new Mesh(new TubeGeometry(cv, 90, 0.42, 10), new MeshStandardMaterial({ color: wh, roughness: 0.7, emissive: "#3a4f78", emissiveIntensity: 0.6 })), X0);
    for (let i = 0; i <= 22; i++) {
      const t = 0.24 + (0.52 * i) / 22,
        a = cv.getPointAt(t),
        e = i % 2 ? 1 : -1,
        bx = X0 + e * (5 + 27 * (1 - Math.abs(i - 11) / 13)),
        b2 = new Vector3(bx, 3.5, z);
      const d = b2.clone().sub(a),
        l = d.length(),
        g = new CylinderGeometry(0.045, 0.045, l, 4);
      const m = new Mesh(g, new MeshBasicMaterial({ color: "#93aedb" }));
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize());
      solid(m, X0);
    }
  }
}
