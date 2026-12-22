import { test, expect } from "@playwright/test";

test.describe("pricing checkout", () => {
  // HackLynx is free for now (EVERYTHING_FREE in lib/access-rules.ts): the plans and their
  // checkout messages are hidden. Restore the plan tests from git history when Pro returns.
  test("pricing says HackLynx is free and offers no subscription", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("free");
    await expect(page.getByRole("button", { name: /Subscribe/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Create a free account" })).toHaveAttribute("href", "/signup");
  });

  test("the checkout route refuses a request from another site", async ({ request }) => {
    const res = await request.post("/api/stripe/checkout", { data: { plan: "monthly" }, headers: { origin: "https://evil.example" } });
    expect(res.status()).toBe(403);
  });

  test("the checkout route needs a sign-in", async ({ request }) => {
    const res = await request.post("/api/stripe/checkout", { data: { plan: "monthly" } });
    expect(res.status()).toBe(401);
  });

  test("the checkout route refuses an unknown plan", async ({ request }) => {
    const res = await request.post("/api/stripe/checkout", { data: { plan: "lifetime" } });
    expect(res.status()).toBe(400);
  });

  test("the checkout route does not answer GET", async ({ request }) => {
    expect((await request.get("/api/stripe/checkout", { maxRedirects: 0 })).status()).toBe(405);
  });
});
