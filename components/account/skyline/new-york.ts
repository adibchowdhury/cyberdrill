import { mix, type Kit } from "./kit";

/** Most towers stand on this line, behind the low buildings on the waterfront. */
const Z = -20;

/** New York, seen from the harbor. */
export function newYork(kit: Kit) {
  const { p, between, tower, face, bar, vault, pole, hull } = kit;
  {
    // Statue of Liberty on its island
    const x = 369,
      z = 12,
      G1 = "#7fa0d6";
    p("cyl", "matte", x, 0, z, 15, 1.2, 7, "#16243f");
    for (let i = 0; i < 9; i++) p("ball", "matte", x - 6 + i * 1.5, 0.9, z + between(-1.6, -0.8), 1.7, 1.4, 1.4, "#132240");
    p("box", "matte", x, 1.4, z, 5.4, 1.6, 4.4, "#3a5482");
    p("box", "matte", x, 4, z, 2.5, 4, 2.5, "#4a6796");
    p("box", "matte", x, 6.1, z, 3.1, 0.4, 3.1, "#5d7cae");
    p("cone", "matte", x, 9.3, z, 2.5, 7.4, 2, G1);
    p("cyl", "matte", x, 9.8, z, 1.25, 3, 1.05, G1);
    p("ball", "matte", x, 11.75, z, 0.85, 1.05, 0.85, G1);
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.36;
      p("box", "matte", x + Math.sin(a) * 0.72, 12.3 + Math.cos(a) * 0.4, z + 0.1, 0.09, 0.75, 0.09, "#a9c6f5", -a);
    }
    p("box", "matte", x - 0.72, 12.3, z, 0.36, 2.9, 0.4, G1, 0.2);
    p("cyl", "matte", x - 1.03, 13.9, z, 0.6, 0.2, 0.6, G1);
    p("ball", "lit", x - 1.05, 14.35, z, 0.55, 0.8, 0.55, "#ffffff");
    p("box", "matte", x + 0.7, 10.1, z + 0.4, 0.7, 1.2, 0.3, G1, -0.2);
  }
  {
    // One World Trade Center: tapering triangles and a spire
    const x = 392,
      w = 4.7,
      h = 42,
      zf = Z + w;
    hull(
      [
        [x - w, 2, zf],
        [x + w, 2, zf],
        [x - w, 2, Z - w],
        [x + w, 2, Z - w],
        [x, h, zf],
        [x, h, Z - w],
        [x - w, h, Z],
        [x + w, h, Z],
      ],
      "#4b6fae",
      x,
    );
    p("box", "matte", x, 0.5, Z, 9.4, 3, 9.4, "#40609a");
    for (let y = 3; y < h - 5; y += 1.35) face(x, zf, Math.max(1.6, 2 * w * (1 - (y - 2) / (h - 2)) - 0.8), y, y + 1.35, 0.3, ["#dbe7ff", "#a9c6f5"], "#3f5f98");
    p("cyl", "matte", x, h + 0.5, Z, 5.4, 1, 5.4, "#5d7cae");
    pole(x, h + 1, h + 12, Z, 0.42, "#c3d3ef");
    p("ball", "lit", x, h + 12.2, Z, 0.5, 0.5, 0.5, "#ffffff");
  }
  {
    // 40 Wall Street and the Woolworth Building
    let x = 402.5;
    tower(x, Z, 6.4, 6.5, -1, 21, "#263c67", 0.2);
    tower(x, Z, 4.6, 5, 21, 24, "#2c4575", 0.2);
    p("pyr", "matte", x, 27.4, Z, 4.8, 6.8, 4.8, "#54719f");
    pole(x, 30, 34, Z, 0.18);
    x = 412;
    tower(x, Z, 8, 7, -1, 13, "#2a4270", 0.22);
    tower(x, Z, 4.6, 5.4, 13, 24, "#304a7b", 0.22);
    tower(x, Z, 3.4, 4.4, 24, 26.5, "#36538a", 0.2);
    p("pyr", "matte", x, 29, Z, 3.6, 5.2, 3.6, "#5d7cae");
    for (const e of [-1, 1]) for (const f of [-1, 1]) p("pyr", "matte", x + e * 2, 25, Z + f * 2.3, 0.8, 2.4, 0.8, "#5d7cae");
  }
  {
    // Brooklyn Bridge: stone towers with pointed arches, and swooping cables
    const z = 10,
      c = "#5674a8",
      D = 5.2,
      TX = [416, 456],
      TH = 18;
    p("box", "matte", 436, D, z, 96, 0.55, 3, "#33496f");
    p("box", "lit", 436, D + 0.33, z + 1.52, 96, 0.1, 0.06, "#8fb4ef");
    for (const X of TX) {
      p("box", "matte", X, TH / 2 - 1, z - 0.9, 6.2, TH - 2, 0.5, "#0f1a30");
      for (const dx of [-2.7, 0, 2.7]) p("box", "matte", X + dx, TH / 2 - 1, z, 1.35, TH, 2.6, c);
      p("box", "matte", X, TH - 1.4, z, 6.8, 3.2, 2.8, c);
      p("box", "matte", X, TH + 0.35, z, 7.3, 0.6, 3.2, "#54719f");
      p("box", "matte", X, 2, z, 7, 6, 3, "#4a6595");
      for (const dx of [-1.35, 1.35]) {
        bar(X + dx - 0.75, 12.9, X + dx, 14.3, z, 0.5, c, "matte");
        bar(X + dx + 0.75, 12.9, X + dx, 14.3, z, 0.5, c, "matte");
      }
    }
    const cab = (x: number) =>
      x < TX[0] ? TH - ((TX[0] - x) / 28) * (TH - D - 0.4) : x > TX[1] ? TH - ((x - TX[1]) / 28) * (TH - D - 0.4) : D + 1.4 + (TH - D - 1.4) * Math.pow((x - 436) / 20, 2);
    for (let x = 388; x < 484; x += 1) {
      const y = cab(x),
        y2 = cab(x + 1);
      bar(x, y, x + 1, y2, z + 1.4, 0.17, "#a9c6f5");
      if (x % 2 === 0 && y > D + 0.8) p("box", "lit", x, (y + D) / 2, z + 1.4, 0.05, y - D, 0.05, "#5f7fb5");
    }
    for (const X of TX) for (const e of [-1, 1]) for (let i = 1; i < 7; i++) bar(X, TH - 0.4, X + e * i * 2.6, D, z + 1.35, 0.045, "#5f7fb5");
  }
  {
    // Empire State Building
    const x = 453;
    tower(x, Z, 12, 8.5, -1, 8, "#263c67", 0.24);
    tower(x, Z, 8.8, 8.2, 8, 19, "#2a4270", 0.24);
    tower(x, Z, 6.6, 7.6, 19, 32.5, "#2f4a7c", 0.24);
    tower(x, Z, 4.8, 6, 32.5, 35.6, "#36538a", 0.4);
    p("box", "lit", x, 34.9, Z + 3.05, 4.4, 1, 0.1, "#dbe7ff");
    p("box", "matte", x, 36.8, Z, 3, 2.4, 3, "#54719f");
    p("cyl", "matte", x, 39.4, Z, 1.5, 3.4, 1.5, "#7d9acb");
    p("cone", "matte", x, 41.6, Z, 1.5, 1.2, 1.5, "#7d9acb");
    pole(x, 42, 49, Z, 0.24, "#c3d3ef");
  }
  {
    // 30 Hudson Yards: the slanted top and the Edge deck
    const x = 466.5,
      w = 3.4;
    hull(
      [
        [x - w, -1, -16.5],
        [x + w, -1, -16.5],
        [x - w, -1, -23],
        [x + w, -1, -23],
        [x - w, 28, -16.8],
        [x + w, 33, -16.8],
        [x - w + 0.6, 31, -23],
        [x + w, 36.5, -22],
      ],
      "#40609a",
      x,
    );
    face(x, -16.5, 6.4, -1, 25, 0.24, ["#dbe7ff", "#a9c6f5"], "#33507f");
    hull(
      [
        [x - w, 24, -16.6],
        [x + w, 24, -16.6],
        [x + w + 3.4, 24, -18.5],
        [x + w, 24.5, -22],
        [x - w, 24.5, -16.6],
        [x + w + 3.4, 24.5, -18.5],
      ],
      "#8fb0e2",
      x,
    );
  }
  {
    // Chrysler Building: the sunburst crown
    const x = 478.5;
    tower(x, Z, 8.4, 7.6, -1, 12, "#263c67", 0.22);
    tower(x, Z, 5.8, 6.4, 12, 28, "#2f4a7c", 0.22);
    let y = 28;
    [5, 4.1, 3.2, 2.3, 1.5].forEach((w) => {
      p("box", "matte", x, y + 0.5, Z, w, 2.2, w, "#7d9acb");
      vault(x, Z, w, w, y + 1.4, "#7d9acb");
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI,
          b = ((k + 1) / 6) * Math.PI,
          m = w / 2 - 0.15;
        bar(x + Math.cos(a) * m, y + 1.4 + Math.sin(a) * m, x + Math.cos(b) * m, y + 1.4 + Math.sin(b) * m, Z + w / 2 + 0.08, 0.13, "#ffffff");
      }
      y += 1.75;
    });
    p("cone", "matte", x, y + 4.6, Z, 1.1, 8, 1.1, "#a9c6f5");
  }
  {
    // Citigroup Center: the 45-degree roof
    const x = 489,
      w = 3.7;
    p("box", "matte", x, 13, Z, 7.4, 28, 7, "#5573a8");
    face(x, Z + 3.5, 7.4, -1, 27, 0.26, ["#dbe7ff", "#a9c6f5"], "#3f5b8d");
    hull(
      [
        [x - w, 27, Z + 3.5],
        [x + w, 27, Z + 3.5],
        [x - w, 27, Z - 3.5],
        [x + w, 27, Z - 3.5],
        [x - w, 34, Z + 3.5],
        [x - w, 34, Z - 3.5],
        [x - w + 1, 34, Z + 3.5],
        [x - w + 1, 34, Z - 3.5],
      ],
      "#6d8cc2",
      x,
    );
  }
  {
    // 432 Park, Central Park Tower, Steinway Tower: the thin ones
    tower(500, Z, 4.4, 4.4, -1, 43, "#6483ba", 0.0);
    face(500, Z + 2.25, 4.4, -1, 43, 0.24, ["#dbe7ff", "#a9c6f5"], "#2b416b", 1.05, 1.5);
    tower(511, Z, 5.6, 5.6, -1, 24, "#3a5a94", 0.22);
    tower(511.4, Z, 4.6, 5.2, 24, 37, "#40609a", 0.22);
    tower(511.8, Z, 3.6, 4.6, 37, 45.5, "#4567a3", 0.22);
    const x = 520;
    for (let i = 0; i < 8; i++) p("box", "matte", x, 10 + i * 1.4, Z - 2.2 + (4.6 - i * 0.5) / 2, 3.1, 22 + i * 2.8, 4.6 - i * 0.5, mix("#304a7b", "#5d7cae", i / 9));
    for (let i = 0; i < 8; i++) face(x, Z - 2.2 + (4.6 - i * 0.5), 3.1, i ? 18.2 + i * 2.8 : -1, 21 + i * 2.8, 0.26, ["#dbe7ff", "#a9c6f5"], "#263a61", 0.95, 1.4);
  }
  {
    // 30 Rockefeller Plaza
    const x = 531.5;
    tower(x, Z, 11, 5, -1, 15, "#2a4270", 0.24);
    tower(x, Z, 8.4, 5.6, 15, 23, "#2c4575", 0.24);
    tower(x, Z, 5.8, 6.2, -1, 28, "#304a7b", 0.24);
    p("box", "lit", x, 28.3, Z + 3.1, 5.4, 0.3, 0.1, "#dbe7ff");
  }
}
