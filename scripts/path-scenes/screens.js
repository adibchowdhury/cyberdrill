/** What is on the two monitors in the banner, for each learning path. Drawn on a canvas, 1024 by 614. */
import * as T from "three";

const W = 1024;
const H = 614;
const MONO = "Consolas, 'Cascadia Mono', Menlo, monospace";
const SANS = "'Segoe UI', system-ui, sans-serif";

function screen(draw) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  draw(g);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

const rect = (g, x, y, w, h, color, r = 0) => {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

/** A desktop: a sweep of folded ribbons behind a symbol, and a taskbar. */
function desktop(tones, symbol) {
  return screen((g) => {
    const back = g.createLinearGradient(0, 0, W, H);
    back.addColorStop(0, tones[0]);
    back.addColorStop(1, tones[1]);
    g.fillStyle = back;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      g.save();
      g.translate(W / 2 + 20, H * 0.98);
      g.rotate(-1.32 + i * 0.33);
      const fold = g.createLinearGradient(-80, 0, 80, 0);
      fold.addColorStop(0, tones[2]);
      fold.addColorStop(0.55, tones[3]);
      fold.addColorStop(1, tones[4]);
      g.fillStyle = fold;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-190, -170, -130, -470, 10, -490);
      g.bezierCurveTo(120, -440, 110, -180, 0, 0);
      g.fill();
      g.restore();
    }
    symbol(g);
    rect(g, 0, H - 42, W, 42, "#0a1428");
    for (let i = 0; i < 8; i++) rect(g, W / 2 - 150 + i * 38, H - 33, 24, 24, i === 0 ? "#ffffff" : ["#4d8dff", "#8fb4ef", "#dbe7ff"][i % 3], 5);
  });
}

/** A terminal window: `lines` are lists of [color, text] pieces. */
function terminal(title, lines, back = "#0b1322", size = 29) {
  return screen((g) => {
    g.fillStyle = "#13294f";
    g.fillRect(0, 0, W, H);
    rect(g, 44, 34, W - 88, H - 68, back, 12);
    rect(g, 44, 34, W - 88, 52, "#1b2c4d", 12);
    g.fillStyle = "#dbe7ff";
    g.font = `600 25px ${SANS}`;
    g.fillText(title, 74, 69);
    g.strokeStyle = "#dbe7ff";
    g.lineWidth = 2.5;
    g.strokeRect(W - 150, 53, 14, 14);
    g.beginPath();
    g.moveTo(W - 200, 61);
    g.lineTo(W - 184, 61);
    g.moveTo(W - 98, 53);
    g.lineTo(W - 83, 68);
    g.moveTo(W - 83, 53);
    g.lineTo(W - 98, 68);
    g.stroke();
    g.font = `${size}px ${MONO}`;
    lines.forEach((pieces, row) => {
      let x = 74;
      for (const [color, text] of pieces) {
        g.fillStyle = color;
        g.fillText(text, x, 134 + row * size * 1.5);
        x += g.measureText(text).width;
      }
    });
  });
}

const INK = "#dbe7ff";
const DIM = "#8ea6cc";
const BLUE = "#6cb0ff";
const GREEN = "#7fe3a1";
const AMBER = "#ffc766";
const RED = "#ff8b94";

function windowsMark(g) {
  for (const [x, y] of [[0, 0], [66, 0], [0, 66], [66, 66]]) rect(g, W / 2 - 63 + x, 240 + y, 60, 60, "#ffffff", 3);
}

function network() {
  return screen((g) => {
    g.fillStyle = "#0b1a30";
    g.fillRect(0, 0, W, H);
    rect(g, 0, 0, W, 54, "#16305a");
    g.fillStyle = INK;
    g.font = `600 26px ${SANS}`;
    g.fillText("Network map", 30, 36);
    const nodes = [[512, 130, "R1"], [300, 280, "SW1"], [724, 280, "SW2"], [140, 460, "PC1"], [330, 460, "PC2"], [500, 460, "AP1"], [690, 460, "SRV1"], [880, 460, "SRV2"]];
    g.strokeStyle = "#2dd4bf";
    g.lineWidth = 5;
    for (const [a, b] of [[0, 1], [0, 2], [1, 2], [1, 3], [1, 4], [1, 5], [2, 6], [2, 7]]) {
      g.beginPath();
      g.moveTo(nodes[a][0], nodes[a][1]);
      g.lineTo(nodes[b][0], nodes[b][1]);
      g.stroke();
    }
    g.textAlign = "center";
    nodes.forEach(([x, y, name], i) => {
      rect(g, x - 52, y - 36, 104, 72, i < 3 ? "#1f6feb" : "#24406e", 12);
      g.fillStyle = "#ffffff";
      g.font = `600 27px ${SANS}`;
      g.fillText(name, x, y + 10);
    });
  });
}

function alerts() {
  return screen((g) => {
    g.fillStyle = "#100f26";
    g.fillRect(0, 0, W, H);
    rect(g, 0, 0, W, 54, "#251f4f");
    g.fillStyle = INK;
    g.font = `600 26px ${SANS}`;
    g.fillText("Security alerts", 30, 36);
    rect(g, 30, 80, 600, 250, "#1a1738", 12);
    g.strokeStyle = "#c084fc";
    g.lineWidth = 6;
    g.lineJoin = "round";
    g.beginPath();
    [260, 236, 250, 206, 226, 176, 214, 120, 190, 158].forEach((y, i) => g[i ? "lineTo" : "moveTo"](60 + i * 60, y + 30));
    g.stroke();
    for (let i = 0; i < 9; i++) rect(g, 40 + i * 66, 570 - 30 - ((i * 53) % 150), 42, 30 + ((i * 53) % 150), i === 7 ? "#ff6b7a" : "#7c5ce0", 5);
    ["High", "Medium", "Low", "Low", "Medium", "Low"].forEach((level, i) => {
      rect(g, 660, 80 + i * 82, 334, 68, "#1a1738", 10);
      rect(g, 676, 98 + i * 82, 12, 32, { High: "#ff6b7a", Medium: AMBER, Low: "#6cb0ff" }[level], 4);
      g.fillStyle = INK;
      g.font = `600 25px ${SANS}`;
      g.fillText(level, 706, 122 + i * 82);
      rect(g, 830, 106 + i * 82, 136, 14, "#4a4478", 6);
    });
  });
}

function cloudMark(g) {
  g.fillStyle = "#ffffff";
  for (const [x, y, r] of [[448, 322, 48], [512, 282, 70], [582, 318, 52]]) {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  rect(g, 448, 312, 134, 58, "#ffffff");
}

export const SCREENS = {
  "windows-administration": () => [
    desktop(["#061a4a", "#0a3fa8", "#0b4fd6", "#2f86ff", "#7cc0ff"], windowsMark),
    terminal("Windows PowerShell", [
      [[INK, "PS C:\\> "], [AMBER, "Install-WindowsFeature"]],
      [[DIM, "     -Name "], [INK, "FS-FileServer"]],
      [],
      [[INK, "PS C:\\> "], [AMBER, "Get-SmbShare"]],
      [],
      [[INK, "PS C:\\> _"]],
    ], "#0a1c44", 33),
  ],
  "linux-administration": () => [
    terminal("admin@web01: ~", [
      [[GREEN, "admin@web01"], [INK, ":"], [BLUE, "~"], [INK, "$ df -h /"]],
      [[DIM, "Filesystem  Size  Used Avail Use%"]],
      [[INK, "/dev/sda2    40G   12G   26G  32%"]],
      [],
      [[GREEN, "admin@web01"], [INK, ":"], [BLUE, "~"], [INK, "$ uptime -p"]],
      [[INK, "up 6 weeks, 2 days"]],
      [],
      [[GREEN, "admin@web01"], [INK, ":"], [BLUE, "~"], [INK, "$ _"]],
    ]),
    terminal("admin@web01: ~", [
      [[INK, "$ systemctl status nginx"]],
      [[GREEN, "* "], [INK, "nginx.service"]],
      [[DIM, "  Loaded: "], [INK, "loaded"]],
      [[DIM, "  Active: "], [GREEN, "active (running)"]],
      [],
      [[INK, "$ _"]],
    ], "#0b1322", 33),
  ],
  "network-engineering": () => [
    network(),
    terminal("SW1", [
      [[INK, "SW1# "], [AMBER, "show vlan brief"]],
      [[DIM, "VLAN Name       Status"]],
      [[INK, "10   Office     "], [GREEN, "active"]],
      [[INK, "20   Servers    "], [GREEN, "active"]],
      [[INK, "30   Guests     "], [GREEN, "active"]],
      [],
      [[INK, "SW1# _"]],
    ], "#0b1322", 33),
  ],
  cybersecurity: () => [
    alerts(),
    terminal("auth.log", [
      [[INK, "$ grep Failed auth.log"]],
      [[RED, "Failed password "], [DIM, "for root"]],
      [[RED, "Failed password "], [DIM, "for admin"]],
      [[RED, "Failed password "], [DIM, "for admin"]],
      [[RED, "Failed password "], [DIM, "for backup"]],
      [],
      [[INK, "$ _"]],
    ], "#0b1322", 33),
  ],
  "cloud-administration": () => [
    desktop(["#062a4a", "#0b6aa8", "#0a6fb8", "#38bdf8", "#a5e3ff"], cloudMark),
    terminal("Cloud Shell", [
      [[INK, "$ "], [AMBER, "az vm list "], [DIM, "-o table"]],
      [[DIM, "Name     Location   Zones"]],
      [[INK, "web-01   eastus     1"]],
      [[INK, "web-02   eastus     2"]],
      [[INK, "db-01    eastus     1"]],
      [],
      [[INK, "$ _"]],
    ], "#0b1322", 33),
  ],
};
