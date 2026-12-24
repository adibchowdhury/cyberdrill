import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { asViewer } from "./viewer";

const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const DARK = "rgb(8, 13, 24)";
const LIGHT = "rgb(242, 245, 250)";
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function contrastProblems(page: Page) {
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    const { axe } = window as unknown as { axe: { run: (root: Document, options: object) => Promise<{ violations: { nodes: { target: string[] }[] }[] }> } };
    const result = await axe.run(document, { runOnly: ["color-contrast"] });
    return result.violations.flatMap((violation) => violation.nodes.map((node) => node.target.join(" ")));
  });
}

test.describe("signed out", () => {
  test("the profile asks for a log in", async ({ page }) => {
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile/);
  });

  test("support is open to everyone, without the report form", async ({ page }) => {
    await page.goto("/support");
    await expect(page.getByRole("heading", { name: "Support & legal", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Report an issue/ })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Account" })).toHaveCount(0);
    await page.getByText("I forgot my password").click();
    await expect(page.getByRole("link", { name: "Reset your password" })).toBeVisible();
    // No donation link has been set up yet, so no button for it.
    await expect(page.getByRole("link", { name: "Donate" })).toHaveCount(0);
  });

  test("a change-of-email link ends in Settings, other links as before", async ({ request }) => {
    test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL, "this route needs the sign-in service settings");
    const target = async (query: string) => (await request.get(`/auth/confirm?${query}`, { maxRedirects: 0 })).headers().location;
    const next = `next=${encodeURIComponent("/account?notice=email-changed")}`;
    expect(await target(next)).toContain("/account?notice=email-changed");
    expect(await target(`${next}&error=access_denied`)).toContain("/account?notice=email-failed");
    expect(await target("type=signup")).toContain("/login?error=");
    expect(await target("type=recovery")).toContain("/forgot-password?error=");
  });
});

test.describe("signed in", () => {
  test.use({ storageState: asViewer("free") });

  test("the profile starts empty and honest", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.getByText("No modules finished yet.")).toBeVisible();
    await expect(page.getByText("No projects finished yet.")).toBeVisible();
    await expect(page.locator("dd")).toHaveText(["0", "0", "0", "0"]);
    await page.getByRole("button", { name: "Edit profile" }).click();
    await expect(page.getByLabel("Occupation")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByLabel("Occupation")).toHaveCount(0);
  });

  test("the account tabs lead to each page", async ({ page }) => {
    await page.goto("/profile");
    const tabs = page.getByRole("navigation", { name: "Account" });
    await tabs.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    await tabs.getByRole("link", { name: "Support & legal" }).click();
    await expect(page.getByRole("heading", { name: "Support & legal", exact: true })).toBeVisible();
  });

  test("dark is the default, and light is remembered", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/account");
    expect(await background(page)).toBe(DARK);
    await page.getByText("Light", { exact: true }).click();
    expect(await background(page)).toBe(LIGHT);
    await page.goto("/projects");
    expect(await background(page)).toBe(LIGHT);
    // The log in page keeps its night skyline.
    await page.context().clearCookies();
    await page.goto("/login");
    expect(await background(page)).toBe(DARK);
  });

  test("match device follows the device", async ({ page }) => {
    await page.goto("/account");
    await page.getByText("Match device", { exact: true }).click();
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(() => background(page)).toBe(LIGHT);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(() => background(page)).toBe(DARK);
  });

  test("notification choices are remembered", async ({ page }) => {
    await page.goto("/account");
    const news = page.getByRole("switch", { name: "New on HackLynx" });
    await expect(news).toBeChecked();
    await news.click();
    await expect(news).not.toBeChecked();
    await page.reload();
    await expect(news).not.toBeChecked();
    await expect(page.getByRole("switch", { name: "Your progress" })).toBeChecked();
  });
});

test.describe("light mode", () => {
  test.use({ storageState: asViewer("free"), contextOptions: { reducedMotion: "reduce" } });
  for (const route of ["/", "/dashboard", "/path", "/projects", "/profile", "/account", "/support", "/path/network-engineering/networking-foundations/how-networks-work/lessons/lesson-1"]) {
    test(`text is readable on ${route}`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("cyberdrill:theme:v1", "light"));
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(await contrastProblems(page)).toEqual([]);
    });
  }

  test("no sideways scrolling on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const route of ["/profile", "/account", "/support"]) {
      await page.goto(route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), route).toBeLessThanOrEqual(0);
    }
  });
});
