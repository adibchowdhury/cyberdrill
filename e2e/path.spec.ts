import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

const PATH_URL = "/path/windows-administration";
const MODULE_URL = `${PATH_URL}/windows-foundations/windows-architecture`;
const LESSON_URL = `${MODULE_URL}/lessons/lesson-1`;
const LESSON_TITLE = "User mode vs kernel mode";

test("path page opens from the path list", async ({ page }) => {
  await page.goto("/path");
  await page.getByRole("link", { name: "Windows Administration", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${PATH_URL}$`));
  await expect(page.locator("h1").first()).toBeVisible();
});

test("module page lists its lessons and opens one", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const response = await page.goto(MODULE_URL);
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("h1").first()).toContainText("Windows Architecture");
  const link = page.locator(`a[href="${LESSON_URL}"]`).first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${LESSON_URL}$`));
  expect(errors).toEqual([]);
});

test("lesson page shows the lesson text", async ({ page }) => {
  const response = await page.goto(LESSON_URL);
  expect(response?.status()).toBeLessThan(400);
  await expect(page.getByText(LESSON_TITLE).first()).toBeVisible();
  await expect(page.getByText("Key ideas").first()).toBeVisible();
});

test("lesson progress saves and survives a reload", async ({ page }) => {
  await page.goto(LESSON_URL);
  await page.getByRole("button", { name: "Mark as complete" }).click();
  await expect(page.getByText("Completed ✓")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Completed ✓")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible();
});

test("lesson progress is stored in the browser, not the server", async ({ page, context }) => {
  await page.goto(LESSON_URL);
  await page.getByRole("button", { name: "Mark as complete" }).click();
  await expect(page.getByText("Completed ✓")).toBeVisible();
  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("cyberdrill:lessons:"));
    return key ? localStorage.getItem(key) : null;
  });
  expect(stored).toContain("windows-administration:1:1");

  // A fresh browser context has no saved progress.
  const fresh = await context.browser()!.newContext({ storageState: asViewer("pro") });
  const other = await fresh.newPage();
  await other.goto(`http://127.0.0.1:3100${LESSON_URL}`);
  await expect(other.getByRole("button", { name: "Mark as complete" })).toBeVisible();
  await fresh.close();
});

test("a lesson shows its animated diagram, not the placeholder", async ({ page }) => {
  await page.goto("/path/network-engineering/networking-foundations/subnetting/lessons/lesson-4");
  await expect(page.getByText("VLSM: biggest subnets first").first()).toBeVisible();
  await expect(page.locator("article figure svg").first()).toBeVisible();
  await expect(page.getByText("{{visual:", { exact: false })).toHaveCount(0);
});

// Next keeps the page you left mounted but hidden, so an open modal dialog there would block every click here.
test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the page a path leads to can be clicked without a reload", async ({ page }) => {
    await page.goto("/path");
    await page.getByRole("button", { name: "View curriculum" }).click();
    await page.getByRole("dialog").locator(`a[href="${PATH_URL}"]`).click();
    // Signed-out visitors log in first.
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByRole("button", { name: "Show password" }).click({ timeout: 10_000 });

    // Going back shows the paths, ready to choose again.
    await page.goBack();
    await expect(page).toHaveURL(/\/path$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("tab", { name: /Linux/ }).click();
    await page.getByRole("button", { name: "View curriculum" }).click();
    await expect(page.getByRole("dialog", { name: "Linux Administration" })).toBeVisible();
  });
});
