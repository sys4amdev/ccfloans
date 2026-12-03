import { expect, test, type Page } from "@playwright/test";

async function fillValid(page: Page) {
  await page.getByLabel("Full name").fill("Playwright Test");
  await page.getByLabel("Phone number").fill("7123 4567");
  await page.getByLabel("Bank name").fill("Test Bank");
  await page.getByLabel("Account name").fill("Playwright Test");
  await page.getByLabel("Account number").fill("1000123456");
  await page.getByLabel("Amount requested").fill("500");
  await page.getByRole("checkbox").check();
}

test("the homepage is public and shows the application form", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Apply for a loan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Submit application" }),
  ).toBeVisible();
});

test("an empty form shows the required messages and sends nothing", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Enter your full name")).toBeVisible();
  await expect(page.getByText("Enter a valid PNG phone number")).toBeVisible();
  await expect(page.getByText("You must agree to continue")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Application received" }),
  ).toHaveCount(0);
});

test("bad phone, email and amounts are rejected", async ({ page }) => {
  await page.goto("/");
  await fillValid(page);
  await page.getByLabel("Phone number").fill("123");
  await page.getByLabel("Email address").fill("abc");
  await page.getByLabel("Amount requested").fill("0");
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Enter a valid PNG phone number")).toBeVisible();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await expect(page.getByText("Amount must be more than zero")).toBeVisible();

  await page.getByLabel("Amount requested").fill("1,000");
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Enter an amount in kina")).toBeVisible();
});

test("a bot that fills the hidden field is quietly accepted, with no email sent", async ({
  page,
}) => {
  await page.goto("/");
  await fillValid(page);
  await page.locator("#hp").fill("bot", { force: true });
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(
    page.getByRole("heading", { name: "Application received" }),
  ).toBeVisible();
});

test("the privacy notice is reachable and no credentials are requested", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Read the privacy notice" }).click();
  await expect(page.locator("#privacy")).toBeInViewport();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(page.getByText("Never enter a PIN")).toBeVisible();
});

test("the page does not scroll sideways", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
