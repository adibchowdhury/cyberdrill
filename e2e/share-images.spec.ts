import { test, expect, type Page } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

async function imageUrl(page: Page, property: string, attr: "property" | "name") {
  return page.locator(`meta[${attr}="${property}"]`).first().getAttribute("content");
}

async function expectShareImage(page: Page, route: string) {
  await page.goto(route);
  const og = await imageUrl(page, "og:image", "property");
  const tw = await imageUrl(page, "twitter:image", "name");
  expect(og, `${route} has og:image`).toBeTruthy();
  expect(tw, `${route} has twitter:image`).toBeTruthy();
  expect(await imageUrl(page, "twitter:card", "name")).toBe("summary_large_image");
  const response = await page.request.get(new URL(og!).pathname);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/png");
}

test("homepage has a share image", async ({ page }) => {
  await expectShareImage(page, "/");
});

test("a path page has a share image", async ({ page }) => {
  await expectShareImage(page, "/path/windows-administration");
});

test("a lesson page has a share image", async ({ page }) => {
  await page.goto("/path/windows-administration");
  const lessonHref = await page.locator('a[href*="/lessons/"]').first().getAttribute("href");
  test.skip(!lessonHref, "no lesson link on the path page");
  await expectShareImage(page, lessonHref!);
});
