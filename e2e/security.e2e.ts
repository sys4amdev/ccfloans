import { expect, test } from "@playwright/test";

const privatePages = [
  "/dashboard",
  "/clients",
  "/loans",
  "/new-loan",
  "/repayments",
  "/reports",
];

for (const path of privatePages) {
  test(`${path} requires sign-in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/sign-in/);
    await expect(page.getByText("Outstanding Balance")).toHaveCount(0);
  });
}

test("private API routes give nothing to a signed-out visitor", async ({
  request,
}) => {
  const doc = await request.get(
    "/api/documents/3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b",
    {
      maxRedirects: 0,
    },
  );
  expect(doc.status()).not.toBe(200);
  expect(doc.headers()["location"] ?? "").not.toContain("r2.cloudflarestorage");

  const report = await request.get("/api/reports/export?report=repayments", {
    maxRedirects: 0,
  });
  expect(report.status()).not.toBe(200);
  expect(await report.text()).not.toContain("Amount Repaid");

  const upload = await request.post("/api/documents/upload", {
    maxRedirects: 0,
  });
  expect(upload.ok()).toBe(false);
});

test("security headers are set", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("SAMEORIGIN");
  expect(h["referrer-policy"]).toBeTruthy();
  expect(h["x-powered-by"]).toBeUndefined();
});
