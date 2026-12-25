import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

const PATHS = ["Windows Administration", "Linux Administration", "Network Engineering", "Cybersecurity", "Cloud Administration"];

test("signed-out visitors choose a path, and do not get a learner's page", async ({ page }) => {
  await page.goto("/path");
  await expect(page.getByRole("heading", { level: 1, name: "Learning paths" })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(PATHS.length);
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("link", { name: "Explore path" })).toHaveAttribute("href", "/path/windows-administration");
  await page.getByRole("tab", { name: /Network/ }).click();
  await expect(panel.getByRole("heading", { name: "Network Engineering" })).toBeVisible();
  await expect(panel.getByRole("link", { name: "Explore path" })).toHaveAttribute("href", "/path/network-engineering");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Cybersecurity|Security/ })).toBeFocused();
  await expect(panel.getByRole("heading", { name: "Cybersecurity" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "All paths" })).toHaveCount(0);
});

test.describe("learning paths for a signed-in learner", () => {
  test.use({ storageState: asViewer("free") });

  test("a new learner is offered a first lesson and sees no made-up progress", async ({ page }) => {
    await page.goto("/path");
    await expect(page.getByRole("heading", { name: "Start your first lesson" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Start lesson" })).toHaveAttribute("href", /\/lessons\//);
    for (const name of PATHS) await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("href", /^\/path\/[a-z-]+$/);
    await expect(page.getByText("Start path")).toHaveCount(PATHS.length);
    await expect(page.getByText(/% complete/)).toHaveCount(0);
  });

  test("an opened lesson can be resumed, and finishing it counts", async ({ page }) => {
    await page.goto("/path/network-engineering/networking-foundations/how-networks-work");
    await page.locator("main a[href*='/lessons/']").first().click();
    await page.waitForURL(/\/lessons\//);
    const lesson = new URL(page.url()).pathname;
    await expect.poll(() => page.evaluate(() => JSON.stringify({ ...localStorage }))).toContain(lesson);
    await page.goto("/path");
    await expect(page.getByRole("link", { name: "Resume lesson" })).toHaveAttribute("href", lesson);
    await expect(page.getByText("0% complete", { exact: true })).toHaveCount(1);

    await page.goto(lesson);
    await page.getByRole("button", { name: "Mark as complete" }).click();
    await expect(page.getByText("Completed ✓")).toBeVisible();
    await page.goto("/path");
    await expect(page.getByRole("link", { name: "Start lesson" })).not.toHaveAttribute("href", lesson);
    await expect(page.getByText("Less than 1% complete")).toHaveCount(1);
  });

  test("a card opens its path from anywhere on it", async ({ page }) => {
    await page.goto("/path");
    // The link lies over the picture, so click the spot the way a mouse does.
    const picture = page.locator(".learner-card").filter({ hasText: "Cybersecurity" }).locator(".learner-rack");
    await picture.scrollIntoViewIfNeeded();
    const spot = (await picture.boundingBox())!;
    await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2);
    await expect(page).toHaveURL(/\/path\/cybersecurity$/);
  });
});
