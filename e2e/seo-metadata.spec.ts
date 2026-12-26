import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

// Every public page has a unique title, a description and a canonical URL that points at itself.
const PAGES = ["/", "/path", "/projects", "/interview-academy", "/pricing", "/blog", "/blog/help-desk-job-no-experience", "/about", "/contact", "/privacy", "/terms", "/path/windows-administration"];

test("public pages have unique titles, descriptions and canonical URLs", async ({ page }) => {
  const titles = new Set<string>();
  for (const route of PAGES) {
    await page.goto(route);
    const title = await page.title();
    expect(title.trim(), `${route} title`).not.toBe("");
    expect(titles.has(title), `${route} title "${title}" is not unique`).toBe(false);
    titles.add(title);
    await expect(page.locator('meta[name="description"]'), `${route} description`).toHaveAttribute("content", /\S/);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical, `${route} canonical`).not.toBeNull();
    expect(new URL(canonical!).pathname, `${route} canonical path`).toBe(route);
  }
});
