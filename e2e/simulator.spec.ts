import { test, expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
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

  await password.fill("HackLynx!2026");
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

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not on screen");
  return box;
}

test("the ticket sits left of the simulated screen and can be hidden and brought back", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SIM_URL);
  const ticket = page.getByRole("complementary", { name: "Ticket" });
  const screen = page.locator("[data-sim-screen]");
  await expect(ticket).toContainText("Password: HackLynx!2026");
  const card = await boxOf(ticket);
  const beside = await boxOf(screen);
  expect(card.x + card.width).toBeLessThanOrEqual(beside.x);

  const toggle = page.getByRole("button", { name: "Ticket", exact: true });
  await toggle.click();
  await expect(ticket).toBeHidden();
  expect((await boxOf(screen)).width).toBeGreaterThan(beside.width + 300);
  await toggle.click();
  await expect(ticket).toBeVisible();
  await expect(page.getByRole("link", { name: "Next module" })).toBeVisible();
});

test("a save from the old wider desktop opens with its window and ticket in reach", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SIM_URL);
  const toggle = page.getByRole("button", { name: "Ticket", exact: true });
  // Any change makes the simulator save.
  await toggle.click();
  await toggle.click();
  // Put a window at the old right edge and the old floating ticket's flags into the save.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<boolean>((resolve) => {
            const open = indexedDB.open("cyberdrill-sim", 1);
            open.onsuccess = () => {
              const store = open.result.transaction("machines", "readwrite").objectStore("machines");
              const cursor = store.openCursor();
              cursor.onsuccess = () => {
                const row = cursor.result;
                if (!row) return resolve(false);
                const state = JSON.parse(row.value);
                state.workspace.ticket = { x: 1100, y: 500, collapsed: true, hidden: true, completedAt: null };
                state.desktop.windows = [
                  { id: "w900", title: "Command Prompt", x: 1350, y: 700, width: 720, height: 420, z: 900, minimized: false, maximized: false, payload: { app: "cmd", cwd: "C:\\Users\\Administrator" } },
                ];
                row.update(JSON.stringify(state)).onsuccess = () => resolve(true);
              };
            };
          }),
      ),
    )
    .toBe(true);
  await page.reload();

  await expect(page.getByRole("complementary", { name: "Ticket" })).toBeVisible();
  await page.getByRole("button", { name: /unlock/i }).click();
  await page.getByLabel("Password").fill("HackLynx!2026");
  await page.keyboard.press("Enter");
  const win = page.getByRole("region", { name: "Command Prompt" });
  await expect(win).toBeVisible();
  const screen = await boxOf(page.locator("[data-sim-screen]"));
  const box = await boxOf(win);
  expect(box.x).toBeGreaterThanOrEqual(screen.x);
  expect(box.x + box.width).toBeLessThanOrEqual(screen.x + screen.width);
  expect(box.y + box.height).toBeLessThanOrEqual(screen.y + screen.height);
  await win.getByRole("button", { name: "Close" }).click();
  await expect(win).toBeHidden();
});
