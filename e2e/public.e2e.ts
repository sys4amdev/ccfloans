import { expect, test } from "@playwright/test";

test("the new-client page is public and shows step 1", async ({ page }) => {
  await page.goto("/new-client");
  await expect(
    page.getByRole("heading", { name: "Apply for a loan" }),
  ).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeVisible();
});

test("step 1 cannot be skipped with empty or bad answers", async ({ page }) => {
  await page.goto("/new-client");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your full name")).toBeVisible();
  await expect(page.getByText("Enter a valid PNG phone number")).toBeVisible();

  await page.getByLabel("Full name").fill("Playwright Test");
  await page.getByLabel("Phone number").fill("123");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter a valid PNG phone number")).toBeVisible();
});

test("the new-client form moves through all three steps and asks for an ID", async ({
  page,
}) => {
  await page.goto("/new-client");
  await page.getByLabel("Full name").fill("Playwright Test");
  await page.getByLabel("Phone number").fill("7123 4567");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Amount you need").fill("0");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Amount must be more than zero")).toBeVisible();
  await page.getByLabel("Amount you need").fill("500");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Where should we send the money?")).toBeVisible();
  await expect(page.getByText("Upload your ID")).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);

  // Everything else filled in, but no ID chosen: nothing is sent
  await page.getByLabel("Bank", { exact: true }).fill("Test Bank");
  await page.getByLabel("Name on account").fill("Playwright Test");
  await page.getByLabel("Account number").fill("1000123456");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByText("Please upload your ID card")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Application received" }),
  ).toHaveCount(0);
});

test("a file that is not an ID image or PDF is refused", async ({ page }) => {
  await page.goto("/new-client");
  await page.getByLabel("Full name").fill("Playwright Test");
  await page.getByLabel("Phone number").fill("7123 4567");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Amount you need").fill("500");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#idCard").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hello"),
  });
  await expect(
    page.getByText("Please upload a JPG, PNG or PDF file."),
  ).toBeVisible();
});

test("the existing-client page validates and accepts a honeypot bot quietly", async ({
  page,
}) => {
  await page.goto("/existing-client");
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Enter your full name")).toBeVisible();
  await expect(page.getByText("You must agree to continue")).toBeVisible();

  await page.getByLabel("Full name").fill("Playwright Test");
  await page.getByLabel("Account number").fill("1000123456");
  await page.getByLabel("Amount requested").fill("500");
  await page.getByRole("checkbox").check();
  await page.locator("#hp").fill("bot", { force: true });
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(
    page.getByRole("heading", { name: "Application received" }),
  ).toBeVisible();
});

test("neither page scrolls sideways", async ({ page }) => {
  for (const path of ["/new-client", "/existing-client"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
