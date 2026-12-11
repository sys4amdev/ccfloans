import { expect, test } from "@playwright/test";

const banner = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Cookie notice" });

test("the banner appears and Accept hides it, even after a reload", async ({
  page,
}) => {
  await page.goto("/new-client");
  await expect(banner(page)).toBeVisible();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(banner(page)).toHaveCount(0);
  await page.reload();
  await expect(banner(page)).toHaveCount(0);
  const cookies = await page.context().cookies();
  expect(cookies.find((c) => c.name === "ccf_cookie_consent")?.value).toBe(
    "accepted",
  );
});

test("Decline is remembered too", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(banner(page)).toHaveCount(0);
  const cookies = await page.context().cookies();
  expect(cookies.find((c) => c.name === "ccf_cookie_consent")?.value).toBe(
    "declined",
  );
});

test("Cookie settings brings the banner back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(banner(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Cookie settings" }).click();
  await expect(banner(page)).toBeVisible();
});

test("the banner never shows on the sign-in page", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(banner(page)).toHaveCount(0);
});
