import { test, expect } from "@playwright/test";

test("robots.txt blocks account pages and /hq and points to the sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  for (const route of ["/dashboard", "/login", "/signup", "/hq", "/auth/"]) {
    expect(body).toContain(`Disallow: ${route}`);
  }
  expect(body).toContain("sitemap.xml");
});

test("sitemap lists public pages and leaves out account pages and /hq", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const body = await res.text();
  for (const route of ["/path", "/about", "/blog", "/blog/help-desk-job-no-experience"]) {
    expect(body).toContain(`${route}</loc>`);
  }
  for (const route of ["/hq", "/dashboard", "/login", "/signup"]) {
    expect(body).not.toContain(`${route}</loc>`);
  }
});
