import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const path = "/workplace-policy";

test("loads with one h1 and headings in order", async ({ page }) => {
  await page.goto(path);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("Workplace policy");
  const levels = await page.locator("h1, h2, h3, h4, h5, h6").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
});

test("footer link reaches the page", async ({ page }) => {
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: "Workplace policy" }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  // Next keeps the previous route mounted under display:none, so count only the visible h1.
  await expect(page.locator("h1:visible")).toHaveCount(1);
  await expect(page.locator("h1:visible")).toHaveText("Workplace policy");
});

test("Start a project link goes to the contact form", async ({ page }) => {
  await page.goto(path);
  await page.locator("main p", { hasText: "Questions about how we work?" }).getByRole("link", { name: "Start a project" }).click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator("#contact form")).toBeVisible();
});

test("no horizontal scroll at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(path);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

test("axe: zero violations", async ({ page }) => {
  await page.goto(path);
  // Scan the settled page: mid-fade text reads as low contrast.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
