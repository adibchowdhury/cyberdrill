import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

// Opens every lesson that embeds a diagram, on desktop and on a phone, and checks the
// layout rules in docs/agents/diagram-standard.md that need a browser:
// the drawing appears, nothing scrolls sideways, labels do not overlap, and no text
// falls outside the drawing.

type Curriculum = { phases: { slug: string; modules: { number: number; slug: string }[] }[] };

function diagramLessons() {
  const lessonsDir = join(process.cwd(), "content", "lessons");
  const found: { url: string; id: string }[] = [];
  for (const pathSlug of readdirSync(lessonsDir)) {
    let curriculum: Curriculum;
    try {
      curriculum = JSON.parse(readFileSync(join(process.cwd(), "lib", "path", "curricula", `${pathSlug}.json`), "utf8"));
    } catch {
      continue;
    }
    for (const file of readdirSync(join(lessonsDir, pathSlug))) {
      const number = Number(file.match(/^(\d+)-/)?.[1]);
      if (!number) continue;
      const phase = curriculum.phases.find((p) => p.modules.some((m) => m.number === number));
      const mod = phase?.modules.find((m) => m.number === number);
      if (!phase || !mod) continue;
      let lesson = 0;
      for (const line of readFileSync(join(lessonsDir, pathSlug, file), "utf8").split(/\r?\n/)) {
        const heading = line.match(/^## Lesson (\d+):/);
        if (heading) lesson = Number(heading[1]);
        const visual = line.match(/^\s*\{\{visual:([a-z0-9-]+)\}\}\s*$/);
        if (visual && lesson) found.push({ url: `/path/${pathSlug}/${phase.slug}/${mod.slug}/lessons/lesson-${lesson}`, id: visual[1] });
      }
    }
  }
  return found;
}

const lessons = diagramLessons();

test("diagram lessons were found", () => {
  expect(lessons.length).toBeGreaterThan(0);
});

for (const width of [1280, 375]) {
  for (const { url, id } of lessons) {
    test(`${id} is laid out cleanly at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url);
      const svg = page.locator("article figure svg").first();
      await expect(svg).toBeVisible();
      // The server sends the desktop layout; after hydration the figure measures itself and swaps
      // to the phone layout, and web fonts swap in too. Measure only once that has settled.
      await page.waitForLoadState("load");
      await page.evaluate(() => document.fonts.ready);

      const measure = () => page.evaluate(() => {
        const svg = document.querySelector("article figure svg")!;
        const box = (el: Element) => {
          const b = el.getBoundingClientRect();
          return { text: el.textContent ?? "", left: b.left, right: b.right, top: b.top, bottom: b.bottom };
        };
        // Text that is always on screen; timed tags and moving packets sit in a group that starts hidden.
        const steady = [...svg.querySelectorAll("text")].filter((t) => !t.closest('g[opacity="0"]')).map(box);
        const overlaps: string[] = [];
        for (let i = 0; i < steady.length; i++) {
          for (let j = i + 1; j < steady.length; j++) {
            const a = steady[i];
            const b = steady[j];
            const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (x > 2 && y > 2) overlaps.push(`"${a.text}" overlaps "${b.text}"`);
          }
        }
        const frame = svg.getBoundingClientRect();
        // Moving packets are left out: they travel between devices, and until their motion starts
        // they rest at the drawing's corner, which would make this check flaky.
        const outside = [...svg.querySelectorAll("text")]
          .filter((t) => !t.closest("g:has(> animateMotion)"))
          .map(box)
          .filter((b) => b.left < frame.left - 1 || b.right > frame.right + 1 || b.top < frame.top - 1 || b.bottom > frame.bottom + 1)
          .map((b) => `"${b.text}" is outside the drawing`);
        return {
          scrolls: document.documentElement.scrollWidth > window.innerWidth,
          problems: [...overlaps, ...outside],
        };
      });

      // Every label is always in the drawing (timed ones are only transparent), so a real problem
      // shows on every measurement; waiting only rides out the layout swap, which is slow on a busy CI runner.
      await expect.poll(async () => (await measure()).scrolls, { message: "the page scrolls sideways", timeout: 15000 }).toBe(false);
      await expect.poll(async () => (await measure()).problems, { timeout: 15000 }).toEqual([]);
    });
  }
}
