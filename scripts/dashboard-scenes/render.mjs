/**
 * Renders the dashboard's project rooms to `public/dashboard/room-<path>.webp` and the positions of their
 * server lights to `components/dashboard/room-lights.json`. Run by hand after changing scene.js:
 *   node scripts/dashboard-scenes/render.mjs
 * Set CHROME_PATH to use a browser other than Playwright's own.
 */
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const kinds = ["windows-administration", "linux-administration", "network-engineering", "cybersecurity", "cloud-administration"];
const WIDTH = 880;
const HEIGHT = 560;
const root = process.cwd();
const html = `<!doctype html><body style="margin:0"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script></body>`;

const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (path === "/") return response.setHeader("content-type", "text/html").end(html);
  try {
    const body = await readFile(join(root, path));
    response.setHeader("content-type", "text/javascript").end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const lights = {};
async function render(kind) {
  // Drawn at twice the saved size, then shrunk, for smooth edges.
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(kind, error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const { leds, data } = await page.evaluate(
    async ([name, width, height]) => {
      const { renderRoom } = await import("/scripts/dashboard-scenes/scene.js");
      const found = renderRoom(name, width, height);
      return { leds: found, data: document.querySelector("canvas").toDataURL("image/png") };
    },
    [kind, WIDTH * 2, HEIGHT * 2],
  );
  await sharp(Buffer.from(data.split(",")[1], "base64")).resize(WIDTH, HEIGHT).webp({ quality: 84 }).toFile(`public/dashboard/room-${kind}.webp`);
  lights[kind] = leds;
  await page.close();
}
await Promise.all(kinds.map(render));
await writeFile("components/dashboard/room-lights.json", `${JSON.stringify(lights, kinds.concat("x", "y", "color"))}\n`);
await browser.close();
server.close();
