import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

const PATHS = ["Windows Administration", "Linux Administration", "Network Engineering", "Cybersecurity", "Cloud Administration"];

test.describe("dashboard", () => {
  test.use({ storageState: asViewer("free") });

  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 632]]) {
    test(`fits one screen at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/dashboard");
      await expect(page.getByText("0 days active")).toBeVisible();
      expect(await page.locator("main").evaluate((main) => main.getBoundingClientRect().bottom)).toBeLessThanOrEqual(height);
      expect(await page.locator("footer").evaluate((footer) => footer.getBoundingClientRect().top)).toBeGreaterThanOrEqual(height);
    });
  }

  test("a new learner gets empty states, not made-up progress", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Pick a path and open your first lesson" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "No project started yet" })).toBeVisible();
    await expect(page.getByText("Lessons you finish and projects you start show up here.")).toBeVisible();
    for (const name of PATHS) await expect(page.getByRole("link", { name: new RegExp(`^${name} 0 / \\d+ lessons$`) })).toBeVisible();
  });

  test("an opened lesson can be resumed and marks today", async ({ page }) => {
    await page.goto("/path/network-engineering/networking-foundations/how-networks-work");
    await page.locator("main a[href*='/lessons/']").first().click();
    await page.waitForURL(/\/lessons\//);
    const lesson = new URL(page.url()).pathname;
    await expect.poll(() => page.evaluate(() => JSON.stringify({ ...localStorage }))).toContain(lesson);
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Resume lesson" })).toHaveAttribute("href", lesson);
    await expect(page.getByText("1 day active")).toBeVisible();
  });
});
