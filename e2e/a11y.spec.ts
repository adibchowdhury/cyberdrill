import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

// Structural accessibility checks for the homepage, the learning paths page a path page and the blog.
const PAGES = ["/", "/path", "/path/windows-administration", "/blog", "/blog/help-desk-job-no-experience"];

for (const route of PAGES) {
  test.describe(`accessibility basics on ${route}`, () => {
    test("has a page title, one h1, a main landmark and a language", async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveTitle(/\S/);
      await expect(page.locator("html")).toHaveAttribute("lang", /\w/);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("main")).toHaveCount(1);
    });

    test("images, links, buttons and form fields have accessible names", async ({ page }) => {
      await page.goto(route);
      const problems = await page.evaluate(() => {
        const out: string[] = [];
        const visible = (el: Element) => {
          const r = (el as HTMLElement).getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
        };
        const named = (el: Element) =>
          (el.getAttribute("aria-label") ?? "").trim() !== "" ||
          (el.getAttribute("aria-labelledby") ?? "") !== "" ||
          (el.getAttribute("title") ?? "").trim() !== "" ||
          (el.textContent ?? "").trim() !== "" ||
          el.querySelector("img[alt]:not([alt=''])") !== null;
        document.querySelectorAll("img").forEach((img) => {
          if (!img.hasAttribute("alt")) out.push(`img without alt: ${img.getAttribute("src")}`);
        });
        document.querySelectorAll("a[href], button").forEach((el) => {
          if (visible(el) && !named(el)) out.push(`unnamed ${el.tagName.toLowerCase()}: ${el.outerHTML.slice(0, 80)}`);
        });
        document.querySelectorAll("input:not([type=hidden]), select, textarea").forEach((el) => {
          const id = el.getAttribute("id");
          const labelled = id ? document.querySelector(`label[for="${id}"]`) !== null : false;
          if (visible(el) && !labelled && !named(el) && !el.closest("label")) {
            out.push(`unlabelled field: ${el.outerHTML.slice(0, 80)}`);
          }
        });
        return out;
      });
      expect(problems).toEqual([]);
    });

    test("heading levels never skip downward", async ({ page }) => {
      await page.goto(route);
      const levels = await page.$$eval("h1, h2, h3, h4, h5, h6", (hs) => hs.map((h) => Number(h.tagName[1])));
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i] - levels[i - 1], `heading order ${levels.join(",")}`).toBeLessThanOrEqual(1);
      }
    });

    test("the first Tab stop is a visible, focusable element", async ({ page }) => {
      await page.goto(route);
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      await expect(focused).toHaveCount(1);
      await expect(focused).toBeVisible();
    });
  });
}
