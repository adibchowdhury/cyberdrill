import { defineConfig, devices } from "@playwright/test";

// Runs against a local production build: `npm run build`, then `npm run e2e`.
// Never point this at the live site.
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Two retries in CI, so a slow run (the diagram checks load hundreds of pages) does not turn main red;
  // Playwright still reports it as flaky, and a real layout problem fails every attempt.
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    // Lets tests act as a free or Pro account with a cookie (see lib/access-rules.ts).
    env: { ...(process.env as Record<string, string>), CYBERDRILL_E2E: "1" },
    timeout: 120_000,
  },
});
