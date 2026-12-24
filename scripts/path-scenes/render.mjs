/**
 * Renders the pictures on the signed-in learning paths page to `public/path/`: `office-<path>.webp` for the
 * banner and `rack-<path>.webp` for the cards. Run by hand after changing scene.js, screens.js or the skyline:
 *   node scripts/path-scenes/render.mjs [office|rack] [path]
 * Set CHROME_PATH to use a browser other than Playwright's own. Much faster with a graphics card.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import ts from "typescript";

const PATHS = ["windows-administration", "linux-administration", "network-engineering", "cybersecurity", "cloud-administration"];
const SIZES = { office: [2000, 800], rack: [800, 548] };
const root = process.cwd();
const TYPES = { ".js": "text/javascript", ".ts": "text/javascript", ".webp": "image/webp" };
const html = `<!doctype html><body style="margin:0"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/","three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script></body>`;

const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (path === "/") return response.setHeader("content-type", "text/html").end(html);
  // The skyline is the site's own TypeScript, which imports its neighbours without an extension.
  const file = extname(path) ? path : `${path}.ts`;
  try {
    let body = await readFile(join(root, file));
    if (file.endsWith(".ts")) body = ts.transpileModule(body.toString(), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    response.setHeader("content-type", TYPES[extname(file)] ?? "text/plain").end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--ignore-gpu-blocklist", "--enable-gpu", "--enable-unsafe-swiftshader"] });
const [onlyKind, onlyPath] = process.argv.slice(2);
for (const kind of Object.keys(SIZES)) {
  if (onlyKind && kind !== onlyKind) continue;
  for (const slug of PATHS) {
    if (onlyPath && slug !== onlyPath) continue;
    const [width, height] = SIZES[kind];
    const page = await browser.newPage();
    page.on("pageerror", (error) => console.error(kind, slug, error.message));
    page.on("console", (message) => message.type() === "error" && console.error(kind, slug, message.text()));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const data = await page.evaluate(
      async (options) => {
        const { renderPicture } = await import("/scripts/path-scenes/scene.js");
        return renderPicture(options);
      },
      { kind, slug, width, height },
    );
    await sharp(Buffer.from(data.split(",")[1], "base64")).webp({ quality: 82 }).toFile(`public/path/${kind}-${slug}.webp`);
    console.log(kind, slug);
    await page.close();
  }
}
await browser.close();
server.close();
