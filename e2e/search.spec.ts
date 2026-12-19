import { test, expect } from "@playwright/test";

test("searches the corpus and shows highlighted matches with timing", async ({ page }) => {
  await page.goto("/");

  await page.fill("#q", "Hello");
  await page.click("button[type=submit]");

  await expect(page.locator(".result")).toHaveCount(2);
  await expect(page.locator("#results")).toContainText("alpha.ts");
  await expect(page.locator("#results")).toContainText("beta.py");
  await expect(page.locator("mark").first()).toHaveText("Hello");
  await expect(page.locator("#status")).toContainText("2 matches");
  await expect(page.locator("#status")).toContainText("ms");
});

test("shows 'No matches' for a term that is not present", async ({ page }) => {
  await page.goto("/");
  await page.fill("#q", "zzznotfoundzzz");
  await page.click("button[type=submit]");
  await expect(page.locator(".empty")).toHaveText("No matches.");
});
