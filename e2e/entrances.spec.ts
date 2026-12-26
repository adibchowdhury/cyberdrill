import { test, expect, type Page } from "@playwright/test";

// The entrances on the public pages (components/layout/enter.tsx), as a signed-out visitor.
const PAGES = ["/", "/path", "/interview-academy", "/pricing", "/blog", "/blog/help-desk-job-no-experience", "/about", "/contact", "/privacy", "/terms", "/login", "/signup", "/forgot-password", "/no-such-page"];

const hidden = (page: Page) => page.$$eval(".enter", (all) => all.filter((element) => Number(getComputedStyle(element).opacity) < 0.99).length);

for (const route of PAGES) {
  test(`${route}: everything comes in, and nothing widens the page`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator(".enter").first()).toBeVisible();
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await wide()).toBeLessThanOrEqual(0);
    // Measured each time: some pages arrive in two parts.
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < (await height()); y += 500) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(60);
    }
    await expect.poll(() => hidden(page)).toBe(0);
    expect(await wide()).toBeLessThanOrEqual(0);
  });
}

test("what is further down waits until it is scrolled to, and comes in once", async ({ page }) => {
  await page.goto("/");
  const title = page.locator("#journey-title");
  const group = page.locator(".enter", { has: title });
  await expect(group).toHaveCSS("opacity", "0");
  await page.waitForTimeout(1200);
  await expect(group).toHaveCSS("opacity", "0");
  await title.scrollIntoViewIfNeeded();
  await expect(group).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(group).toHaveCSS("opacity", "1");
});

test("jumping straight to the end leaves nothing hidden on the way", async ({ page }) => {
  await page.goto("/interview-academy");
  await expect.poll(() => hidden(page)).toBeGreaterThan(5);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect.poll(() => hidden(page)).toBe(0);
});

test("entrances still work after moving to another page and back", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("contentinfo").getByRole("link", { name: "Contact" }).click();
  await expect(page.getByRole("heading", { name: "Contact", exact: true })).toBeVisible();
  await page.goBack();
  await page.locator("#start-title").scrollIntoViewIfNeeded();
  await expect(page.locator(".enter", { has: page.locator("#start-title") })).toHaveCSS("opacity", "1");
});

test("reduced motion: everything is simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await hidden(page)).toBe(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("everything is simply there", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator(".enter", { has: page.locator("#start-title") })).toHaveCSS("opacity", "1");
  });
});
