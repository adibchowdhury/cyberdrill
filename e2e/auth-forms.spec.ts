import { test, expect, type Page } from "@playwright/test";

// These tests never create an account or log in. Every submit used here is
// rejected by the form or the server action before it reaches Supabase.

const HAS_SUPABASE =
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

// Skips the browser's own validation so the server action's checks run.
async function skipBrowserValidation(page: Page) {
  await page.locator("form").evaluate((form) => {
    (form as HTMLFormElement).noValidate = true;
  });
}

test.describe("log in form", () => {
  test("has labelled email and password fields and links", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1, name: "Log in" })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password");
    await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
    await expect(page.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup");
  });

  test("browser validation blocks an empty or malformed submit", async ({ page }) => {
    await page.goto("/login");
    const email = page.getByLabel("Email");
    const password = page.getByLabel("Password", { exact: true });
    await expect(email).toHaveJSProperty("required", true);
    await expect(password).toHaveJSProperty("required", true);

    await page.getByRole("button", { name: "Log in" }).click();
    await expect(email).toHaveJSProperty("validity.valueMissing", true);

    await email.fill("not-an-email");
    await password.fill("whatever1");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(email).toHaveJSProperty("validity.typeMismatch", true);
    await expect(page).toHaveURL(/\/login$/);
  });

  test("the server asks for both fields when the browser check is skipped", async ({ page }) => {
    await page.goto("/login");
    await skipBrowserValidation(page);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator("main [role=alert]")).toHaveText("Enter your email and password.");
  });

  test("the password can be shown, and a refused submit keeps the email", async ({ page }) => {
    await page.goto("/login");
    const password = page.getByLabel("Password", { exact: true });
    await password.fill("whatever1");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(password).toHaveAttribute("type", "password");

    await skipBrowserValidation(page);
    await page.getByLabel("Email").fill("someone@example.com");
    await password.fill("");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator("main [role=alert]")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("someone@example.com");
  });

  test("shows an error passed in the URL", async ({ page }) => {
    await page.goto("/login?error=Link%20expired");
    await expect(page.locator("main [role=alert]")).toHaveText("Link expired");
  });

  test("keeps a safe next path on the sign up link and drops an unsafe one", async ({ page }) => {
    await page.goto("/login?next=/path");
    await expect(page.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup?next=%2Fpath");
    await page.goto("/login?next=https://evil.example/");
    await expect(page.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup");
  });
});

test.describe("sign up form", () => {
  test("has labelled fields and a link to log in", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("autocomplete", "new-password");
    await expect(page.getByRole("link", { name: "Log in" }).last()).toHaveAttribute("href", "/login");
  });

  test("tells people the Terms, Privacy Policy and 13+ rule apply", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByText("confirm you are at least 13")).toBeVisible();
    const notice = page.locator("form").getByText("By creating an account");
    await expect(notice.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    await expect(notice.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  });

  test("browser validation requires a password of at least 8 characters", async ({ page }) => {
    await page.goto("/signup");
    const password = page.getByLabel("Password", { exact: true });
    await expect(password).toHaveAttribute("minlength", "8");
    await page.getByLabel("Email").fill("someone@example.com");
    await password.fill("short");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(password).toHaveJSProperty("validity.tooShort", true);
    await expect(page).toHaveURL(/\/signup$/);
  });

  test("the server rejects a short password when the browser check is skipped", async ({ page }) => {
    await page.goto("/signup");
    await skipBrowserValidation(page);
    await page.getByLabel("Email").fill("someone@example.com");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page.locator("main [role=alert]")).toHaveText("Password must be at least 8 characters.");
  });

  test("the server asks for both fields when they are empty", async ({ page }) => {
    await page.goto("/signup");
    await skipBrowserValidation(page);
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page.locator("main [role=alert]")).toHaveText("Enter your email and password.");
  });
});

test.describe("forgot password form", () => {
  test("has an email field and a way back to log in", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.getByLabel("Email")).toHaveJSProperty("required", true);
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to log in" })).toHaveAttribute("href", "/login");
  });

  test("browser validation blocks an empty email", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByLabel("Email")).toHaveJSProperty("validity.valueMissing", true);
  });

  test("the server rejects an email without a domain dot", async ({ page }) => {
    await page.goto("/forgot-password");
    await skipBrowserValidation(page);
    // Passes the browser's type=email check but not the server's.
    await page.getByLabel("Email").fill("someone@localhost");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.locator("main [role=alert]")).toHaveText("Enter a valid email address.");
  });

  test("explains an invalid or expired reset link", async ({ page }) => {
    await page.goto("/forgot-password?error=link_invalid");
    await expect(page.locator("main [role=alert]")).toContainText("invalid or has expired");
  });
});

test.describe("reset password page", () => {
  test.skip(!HAS_SUPABASE, "Needs the Supabase environment variables to render the page");

  test("sends a visitor without a reset link to request a new one", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page).toHaveURL(/\/forgot-password\?error=link_invalid$/);
    await expect(page.locator("main [role=alert]")).toContainText("invalid or has expired");
  });
});

test.describe("accessible form messages", () => {
  test("sign up states the password rule and links it to the field", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByLabel("Password", { exact: true })).toHaveAccessibleDescription("At least 8 characters.");
  });

  test("a server error is linked to the fields it concerns", async ({ page }) => {
    await page.goto("/login");
    await skipBrowserValidation(page);
    await page.getByRole("button", { name: "Log in" }).click();
    const alert = page.locator("main [role=alert]");
    await expect(alert).toHaveText("Enter your email and password.");
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Email")).toHaveAccessibleDescription("Enter your email and password.");
    await expect(page.getByLabel("Password", { exact: true })).toHaveAccessibleDescription("Enter your email and password.");
  });

  test("forgot password links its error to the email field", async ({ page }) => {
    await page.goto("/forgot-password");
    await skipBrowserValidation(page);
    await page.getByLabel("Email").fill("someone@localhost");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByLabel("Email")).toHaveAccessibleDescription("Enter a valid email address.");
  });
});
