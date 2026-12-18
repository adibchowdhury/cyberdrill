import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

test.describe("account page", () => {
  test("a signed-out visitor is sent to log in", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=%2Faccount/);
  });

  test("a signed-in learner sees the delete section", async ({ browser }) => {
    const context = await browser.newContext({ storageState: asViewer("free") });
    const page = await context.newPage();
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "Your account", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Delete your account" })).toBeVisible();
    await context.close();
  });

  test("the delete route refuses a request from another site", async ({ request }) => {
    const res = await request.post("/api/account/delete", { data: { confirm: "x@y.z" }, headers: { origin: "https://evil.example" } });
    expect(res.status()).toBe(403);
  });

  test("the delete route needs a sign-in", async ({ request }) => {
    const res = await request.post("/api/account/delete", { data: { confirm: "x@y.z" } });
    expect(res.status()).toBe(401);
  });

  test("the delete route does not answer GET", async ({ request }) => {
    expect((await request.get("/api/account/delete", { maxRedirects: 0 })).status()).toBe(405);
  });
});
