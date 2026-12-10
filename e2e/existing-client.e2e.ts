import { expect, test, type Page } from "@playwright/test";

const mockVerify = (page: Page, body: object, status = 200) =>
  page.route("**/api/verify-client", (route) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    }),
  );

async function checkDetails(page: Page) {
  await page.goto("/existing-client");
  await page.getByLabel("Account number").fill("1000 123 456");
  await page.getByLabel("Phone number").fill("7123 4567");
  await page.getByRole("button", { name: "Check my details" }).click();
}

test("the page starts with the verify step only", async ({ page }) => {
  await page.goto("/existing-client");
  await expect(page.getByLabel("Account number")).toBeVisible();
  await expect(page.getByLabel("Phone number")).toBeVisible();
  await expect(page.getByLabel("Amount requested (PGK)")).toHaveCount(0);
});

test("bad details are caught before anything is sent", async ({ page }) => {
  await page.goto("/existing-client");
  await page.getByRole("button", { name: "Check my details" }).click();
  await expect(
    page.getByText("Enter your account number using digits only"),
  ).toBeVisible();
  await expect(
    page.getByText("Enter your phone number, for example 7123 4567"),
  ).toBeVisible();
});

test("details that do not match offer registration or contact", async ({
  page,
}) => {
  await mockVerify(page, { status: "not_found" });
  await checkDetails(page);
  await expect(page.getByText("We couldn't match these details")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Register as a new client" }),
  ).toHaveAttribute("href", /new-client/);
  await expect(page.getByRole("link", { name: "Contact us" })).toHaveAttribute(
    "href",
    /contact/,
  );
  await expect(page.getByLabel("Amount requested (PGK)")).toHaveCount(0);
});

test("rate limit and outage messages are clear", async ({ page }) => {
  await mockVerify(
    page,
    { status: "rate_limited", retryAfterSeconds: 600 },
    429,
  );
  await checkDetails(page);
  await expect(page.getByText("about 10 minutes")).toBeVisible();

  await page.unroute("**/api/verify-client");
  await mockVerify(page, { status: "unavailable" }, 503);
  await page.getByRole("button", { name: "Check my details" }).click();
  await expect(
    page.getByText("We can't check your details right now"),
  ).toBeVisible();
  await expect(page.getByLabel("Amount requested (PGK)")).toHaveCount(0);
});

test("verified details open the short form, and a different account needs notes", async ({
  page,
}) => {
  await mockVerify(page, { status: "verified" });
  await checkDetails(page);
  await expect(page.getByText("Details checked.")).toBeVisible();
  await expect(page.getByText("••••3456")).toBeVisible();

  await page.getByLabel("Full name").fill("Playwright Test");
  await page.getByLabel("Amount requested (PGK)").fill("500");
  await page.getByRole("checkbox", { name: /different bank account/i }).check();
  await page.getByRole("checkbox", { name: /authorize/i }).check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(
    page.getByText(
      "Enter the bank, account name and account number to pay into",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Application received" }),
  ).toHaveCount(0);
});

test("a bot that fills the hidden field is quietly accepted, with nothing sent", async ({
  page,
}) => {
  await mockVerify(page, { status: "verified" });
  await checkDetails(page);
  await page.getByLabel("Full name").fill("Playwright Test");
  await page.getByLabel("Amount requested (PGK)").fill("500");
  await page.getByRole("checkbox", { name: /authorize/i }).check();
  await page.locator("#hp").fill("bot", { force: true });
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(
    page.getByRole("heading", { name: "Application received" }),
  ).toBeVisible();
});

test("the Change link goes back to the verify step", async ({ page }) => {
  await mockVerify(page, { status: "verified" });
  await checkDetails(page);
  await page.getByRole("button", { name: "Change" }).click();
  await expect(page.getByLabel("Account number")).toBeVisible();
  await expect(page.getByLabel("Amount requested (PGK)")).toHaveCount(0);
});
