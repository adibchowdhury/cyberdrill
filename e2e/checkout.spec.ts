import { test, expect } from "@playwright/test";

test.describe("pricing checkout", () => {
  test("both Pro plans have a working subscribe button", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.getByRole("button", { name: "Subscribe monthly" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Subscribe yearly" })).toBeEnabled();
  });

  test("a signed-out visitor is sent to log in, not to pay", async ({ page }) => {
    await page.goto("/pricing");
    await page.getByRole("button", { name: "Subscribe monthly" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fpricing/);
  });

  for (const [result, text] of [
    ["cancelled", /you have not been charged/],
    ["unavailable", /not open yet/],
    ["error", /could not start checkout/],
    ["success", /Thank you/],
  ] as const) {
    test(`?checkout=${result} shows a clear message`, async ({ page }) => {
      await page.goto(`/pricing?checkout=${result}`);
      await expect(page.getByRole("status")).toContainText(text);
    });
  }

  test("an unknown result shows no message", async ({ page }) => {
    await page.goto("/pricing?checkout=__proto__");
    await expect(page.getByRole("status")).toHaveCount(0);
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
