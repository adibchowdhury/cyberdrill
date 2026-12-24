import { test, expect, type Page } from "@playwright/test";
import { asViewer } from "./viewer";

// The Projects page as a learner with some saved work.
test.use({ storageState: asViewer("pro") });

const row = (page: Page, title: string) => page.locator(".projects-row", { has: page.getByRole("button", { name: title, exact: true }) });

test("a new learner sees every project and no made-up progress", async ({ page }) => {
  await page.goto("/projects");
  await expect(page.getByRole("button", { name: /^All projects \d{3}$/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".projects-row")).toHaveCount(24);
  const panel = page.getByRole("complementary", { name: "Selected project" });
  await expect(panel.getByRole("link", { name: "Start project" })).toBeVisible();
  await expect(panel.getByRole("progressbar")).toHaveCount(0);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(page.locator(".projects-row")).toHaveCount(48);
  await page.getByRole("button", { name: /^Completed/ }).click();
  await expect(page.getByText("You have not completed a project yet.")).toBeVisible();
});

test("a project in progress comes first, with the tasks done so far", async ({ page }) => {
  await page.goto("/projects");
  const first = page.locator(".projects-row").first();
  const title = await page.locator(".projects-pick").nth(3).innerText();
  // Open the fourth project, so its simulator records the tasks.
  await row(page, title).click();
  const href = await page.getByRole("link", { name: "Start project" }).getAttribute("href");
  await page.goto(href!);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cyberdrill:sims:projects:guest:tasks:v1")), { timeout: 20_000 }).toContain('"done":0');
  await page.goto("/projects");
  await expect(first).toContainText(title);
  await expect(first).toContainText("In progress");
  const panel = page.getByRole("complementary", { name: "Selected project" });
  await expect(panel).toContainText(/0 of \d+ tasks? complete/);
  await expect(panel.getByRole("link", { name: "Resume project" })).toHaveAttribute("href", href!);
});

test("search, the learning path, filters and tabs work together and stay in the address", async ({ page }) => {
  await page.goto("/projects");
  await page.getByLabel("Learning path", { exact: true }).selectOption("cybersecurity");
  await expect(page).toHaveURL(/\?path=cybersecurity$/);
  await expect(page.locator(".projects-row").first()).toContainText("Cybersecurity");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("button", { name: "Incident", exact: true }).click();
  await expect(page).toHaveURL(/type=INC/);
  for (const text of await page.locator(".projects-row").allInnerTexts()) expect(text).toContain("Incident");
  await page.getByLabel("Search projects").fill("zzzz");
  await expect(page.getByText("No projects match your search and filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByLabel("Search projects")).toHaveValue("");
  await page.goBack();
  await expect(page.getByLabel("Learning path", { exact: true })).toHaveValue("cybersecurity");
});

test("saved projects are kept", async ({ page }) => {
  await page.goto("/projects");
  const title = await page.locator(".projects-pick").nth(2).innerText();
  await page.getByRole("button", { name: `Save ${title}` }).click();
  await page.reload();
  await page.getByRole("button", { name: "Saved 1" }).click();
  await expect(page.locator(".projects-row")).toHaveCount(1);
  await expect(page.locator(".projects-row")).toContainText(title);
  await page.getByRole("button", { name: `Save ${title}` }).click();
  await expect(page.getByText("You have no saved projects.")).toBeVisible();
});

test("a finished project is completed", async ({ page }) => {
  await page.goto("/projects");
  const href = await page.getByRole("link", { name: "Start project" }).getAttribute("href");
  const slug = href!.split("/").pop()!;
  await page.evaluate((key) => localStorage.setItem("cyberdrill:sims:projects:guest:tasks:v1", JSON.stringify({ [key]: { done: 5, total: 5, completedAt: "2026-12-20T18:00:00.000Z" } })), slug);
  await page.goto("/projects?tab=completed");
  await expect(page.locator(".projects-row")).toHaveCount(1);
  await expect(page.getByRole("complementary", { name: "Selected project" })).toContainText("Completed on December 20, 2026");
});

test("on a phone, a project opens inside the list", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/projects");
  const pick = page.locator(".projects-pick").nth(1);
  await expect(page.getByRole("link", { name: "Start project" })).toHaveCount(0);
  await pick.click();
  await expect(pick).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".projects-row").nth(1).getByRole("link", { name: "Start project" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await pick.click();
  await expect(page.getByRole("link", { name: "Start project" })).toHaveCount(0);
});
