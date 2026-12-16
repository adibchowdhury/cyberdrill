import { test, expect } from "@playwright/test";
import { asViewer } from "./viewer";

// Learning content needs an account: these pages are checked as a Pro account.
test.use({ storageState: asViewer("pro") });

const SIM_URL = "/path/windows-administration/windows-server-infrastructure/windows-server-deployment/build-a-windows-server";

test("simulator unlocks by keyboard, signs in and runs a PowerShell command", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(SIM_URL);

  // The lock screen is a button, so Enter unlocks it.
  const lock = page.getByRole("button", { name: /unlock/i });
  await expect(lock).toBeVisible();
  await lock.focus();
  await page.keyboard.press("Enter");

  const password = page.getByLabel("Password");
  await expect(password).toBeFocused();
  await password.fill("wrong password");
  await page.keyboard.press("Enter");
  await expect(page.getByText("The password is incorrect")).toBeVisible();

  await password.fill("CyberDrill!2026");
  await page.keyboard.press("Enter");

  // Open PowerShell from the taskbar search box, using the keyboard only.
  await page.getByRole("textbox", { name: "Search", exact: true }).fill("powershell");
  await page.keyboard.press("Enter");

  const input = page.getByLabel("Windows PowerShell command");
  await expect(input).toBeVisible();
  await input.fill("Get-Date");
  await page.keyboard.press("Enter");

  // Output goes to a live region that screen readers announce.
  const log = page.getByRole("log", { name: "Windows PowerShell output" });
  await expect(log).toContainText("Get-Date");
  expect(errors).toEqual([]);
});
