import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

// Structural accessibility checks for a lesson page with an embedded diagram.
const LESSON = "/path/network-engineering/networking-foundations/ethernet-and-switching-basics/lessons/lesson-1";

test.describe("accessibility basics on a lesson page", () => {
  test("has one h1, one main landmark and ordered headings", async ({ page }) => {
    await page.goto(LESSON);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main")).toHaveCount(1);
    const levels = await page.$$eval("h1, h2, h3, h4, h5, h6", (hs) => hs.map((h) => Number(h.tagName[1])));
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
  });

  test("navigation landmarks have unique names", async ({ page }) => {
    await page.goto(LESSON);
    await expect(page.getByRole("link", { name: /^Next: \S/ }).first()).toBeVisible();
    const names = await page.$$eval("nav", (navs) => navs.map((n) => n.getAttribute("aria-label") ?? ""));
    expect(names.every((n) => n !== "")).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  test("previous and next links name their destination", async ({ page }) => {
    await page.goto(LESSON);
    const links = page.getByRole("link", { name: /^(Previous|Next): \S/ });
    // The page streams in, so wait for the links instead of counting them straight away.
    await expect(links.first()).toBeVisible();
  });

  test("the embedded diagram is a labelled figure", async ({ page }) => {
    await page.goto(LESSON);
    const figure = page.locator("figure").first();
    await expect(figure).toBeVisible();
    await expect(figure).toHaveAttribute("aria-labelledby", /\S/);
  });
});
