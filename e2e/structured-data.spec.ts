import { test, expect, type Page } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

type Data = { "@type": string; name?: string; headline?: string; description?: string; url?: string; provider?: { name?: string }; itemListElement?: { position: number; name: string; item: string }[] };

async function structuredData(page: Page) {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((text) => JSON.parse(text) as Data);
}

test("homepage describes the Organization", async ({ page }) => {
  await page.goto("/");
  const org = (await structuredData(page)).find((item) => item["@type"] === "Organization");
  expect(org?.name).toBe("HackLynx");
  expect(org?.description).toMatch(/\S/);
});

test("a path page describes a Course", async ({ page }) => {
  await page.goto("/path/windows-administration");
  const course = (await structuredData(page)).find((item) => item["@type"] === "Course");
  expect(course?.name).toMatch(/Windows/);
  expect(new URL(course!.url!).pathname).toBe("/path/windows-administration");
  expect(course?.provider?.name).toBe("HackLynx");
});

test("a blog article describes a BlogPosting", async ({ page }) => {
  await page.goto("/blog/help-desk-job-no-experience");
  const article = (await structuredData(page)).find((item) => item["@type"] === "BlogPosting");
  expect(article).toMatchObject({ headline: await page.locator("h1").innerText(), datePublished: "2026-12-25", author: { name: "HackLynx" } });
});

test("a lesson page has a BreadcrumbList ending at the lesson", async ({ page }) => {
  await page.goto("/path/windows-administration");
  const lessonHref = await page.locator('a[href*="/lessons/"]').first().getAttribute("href");
  test.skip(!lessonHref, "no lesson link on the path page");
  await page.goto(lessonHref!);
  const crumbs = (await structuredData(page)).find((item) => item["@type"] === "BreadcrumbList");
  const items = crumbs?.itemListElement ?? [];
  expect(items.length).toBeGreaterThanOrEqual(4);
  expect(items.map((entry) => entry.position)).toEqual(items.map((_, index) => index + 1));
  expect(new URL(items.at(-1)!.item).pathname).toBe(new URL(page.url()).pathname);
});
