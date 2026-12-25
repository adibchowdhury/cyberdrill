import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

const PATH_URL = "/path/windows-administration";
const FREE_MODULE = `${PATH_URL}/windows-foundations/windows-architecture`;
const FREE_LESSON = `${FREE_MODULE}/lessons/lesson-1`;
const FREE_PROJECT = `${FREE_MODULE}/choose-the-right-windows-edition`;
const PRO_MODULE = `${PATH_URL}/core-systems-administration/local-users-and-groups`;
const PRO_LESSON = `${PRO_MODULE}/lessons/lesson-1`;
const PRO_PROJECT = `${PRO_MODULE}/set-up-accounts-on-a-shared-workstation`;
const PRO_NOTICE = /is part of HackLynx Pro/;

test.describe("signed out", () => {
  for (const url of [PATH_URL, FREE_MODULE, FREE_LESSON, FREE_PROJECT, PRO_LESSON]) {
    test(`${url} sends visitors to log in, then back`, async ({ page }) => {
      await page.goto(url);
      await expect(page).toHaveURL(/\/login\?next=/);
      const next = new URL(page.url()).searchParams.get("next");
      expect(next?.startsWith(url)).toBe(true);
      await expect(page.locator("main")).not.toContainText("kernel mode");
    });
  }

  test("the sitemap lists no path, lesson or project pages", async ({ request }) => {
    const body = await (await request.get("/sitemap.xml")).text();
    expect(body).not.toContain("/lessons/");
    expect(body).not.toContain(`${PATH_URL}</loc>`);
  });

  test("/projects shows signed-out visitors what the projects are", async ({ page }) => {
    await page.goto("/projects");
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator("h1")).toContainText("Practice the job");
    await expect(page.getByLabel("Primary").getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
    await page.getByRole("button", { name: "A branch needs file shares" }).click();
    await expect(page.getByText("How would you give two teams their own shared files?")).toBeVisible();
    await expect(page.locator(".projects-page")).toHaveCount(0);
  });

  test("/path#projects scrolls to the sample projects", async ({ page }) => {
    await page.goto("/path#projects");
    await expect(page.locator("#projects")).toBeInViewport({ ratio: 0.1 });
    await expect(page.getByRole("heading", { name: /Build a Windows file server/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/signup");
    await expect(page.locator("p.line-clamp-3")).toHaveCount(0);
  });
});

test.describe("free account", () => {
  test.use({ storageState: asViewer("free") });

  test("opens phase 1 lessons", async ({ page }) => {
    await page.goto(FREE_LESSON);
    await expect(page.locator("h1")).toHaveText("User mode vs kernel mode");
    await expect(page.getByText(PRO_NOTICE)).toHaveCount(0);
  });

  for (const url of [PRO_MODULE, PRO_LESSON, PRO_PROJECT]) {
    test(`${url} shows the Pro notice instead of content`, async ({ page }) => {
      await page.goto(url);
      await expect(page.getByText(PRO_NOTICE)).toBeVisible();
      await expect(page.getByRole("link", { name: "See Pro pricing" })).toHaveAttribute("href", "/pricing");
      await expect(page.getByText("What Pro adds")).toBeVisible();
      await expect(page.getByText("The Interview Academy.", { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Key ideas" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Mark as complete" })).toHaveCount(0);
    });
  }

  test("later phases are marked Pro on the path page", async ({ page }) => {
    await page.goto(`${PATH_URL}?phase=core-systems-administration`);
    await expect(page.getByText(/Phase 2 is part of HackLynx Pro/)).toBeVisible();
  });

  test("the Interview Academy is Pro", async ({ page }) => {
    await page.goto("/interview-academy");
    await expect(page.getByText(/The Interview Academy is part of HackLynx Pro/)).toBeVisible();
    await page.goto("/interview-academy/recruiter-screening");
    await expect(page).toHaveURL(/\/interview-academy$/);
  });
});

test.describe("Pro account", () => {
  test.use({ storageState: asViewer("pro") });

  test("opens later phases", async ({ page }) => {
    await page.goto(PRO_LESSON);
    await expect(page.locator("h1")).toHaveText("Local and built-in accounts");
    await expect(page.getByText(PRO_NOTICE)).toHaveCount(0);
  });
});
