import { expect, test } from "@playwright/test";

const bar = ".top-bar-pill";

test("the top bar floats, with its links in the middle", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.goto("/about");
  const nav = await page.getByRole("navigation", { name: "Primary" }).boundingBox();
  expect(Math.abs(nav!.x + nav!.width / 2 - 720)).toBeLessThan(2);
  // It stays in view, and the space beside it still belongs to the page.
  await page.mouse.wheel(0, 600);
  await expect.poll(async () => (await page.locator(bar).boundingBox())!.y).toBe(12);
  expect(await page.evaluate(() => Boolean(document.elementFromPoint(8, 40)?.closest(".top-bar")))).toBe(false);
});

test("the top bar is in the same place on every page", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  for (const route of ["/", "/path", "/projects", "/interview-academy", "/about", "/login"]) {
    await page.goto(route);
    await expect(page.locator(bar)).toHaveCount(1);
    const box = await page.locator(bar).boundingBox();
    expect([box!.x, box!.width], route).toEqual([140, 1640]);
  }
});

for (const width of [320, 390, 1024]) {
  test(`nothing sits under the top bar or outside it at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const route of ["/", "/path", "/login", "/about", "/blog"]) {
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
      // The bar is streamed: a placeholder shows until the real one takes its place.
      await expect(page.locator(bar)).toHaveCount(1);
      const [fits, clear] = await page.locator(bar).evaluate((element) => {
        const box = element.getBoundingClientRect();
        const first = document.querySelector("#hero img, main h1")!.getBoundingClientRect();
        return [box.left >= 0 && box.right <= window.innerWidth && element.scrollWidth <= Math.ceil(box.width), first.top + window.scrollY >= box.bottom];
      });
      expect(fits, `${route} bar fits`).toBe(true);
      expect(clear, `${route} heading is clear of the bar`).toBe(true);
    }
  });
}
