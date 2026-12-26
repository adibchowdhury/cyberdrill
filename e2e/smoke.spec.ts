import { test, expect } from "@playwright/test";

const PUBLIC_PAGES = [
  "/",
  "/path",
  "/projects",
  "/interview-academy",
  "/pricing",
  "/workplace",
  "/blog",
  "/blog/help-desk-job-no-experience",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
];

const ACCOUNT_PAGES = ["/login", "/signup", "/forgot-password"];

for (const route of [...PUBLIC_PAGES, ...ACCOUNT_PAGES]) {
  test(`page ${route} loads without errors`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    const response = await page.goto(route);
    expect(response?.status(), `status for ${route}`).toBeLessThan(400);
    await expect(page.locator("body")).not.toBeEmpty();
    // /workplace is a 3D scene and has no heading.
    if (route !== "/workplace") {
      await expect(page.locator("h1").first()).toBeVisible();
    }
    expect(pageErrors).toEqual([]);
  });
}

test("unknown route shows the 404 page", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
});

test("old routes redirect to current pages", async ({ page }) => {
  await page.goto("/careers");
  await expect(page).toHaveURL(/\/path$/);
  await page.goto("/interviews");
  await expect(page).toHaveURL(/\/interview-academy$/);
  await page.goto("/learn");
  await expect(page).toHaveURL(/\/path$/);
});
