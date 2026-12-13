import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import pg from "pg";

// Invoices (task.md, Task 2 §2.6). Needs a signed-in admin:
//   E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD  an admin on the server under test
//   E2E_DATABASE_URL                     optional, localhost only: clears login rate-limit hits first
// Run against a local database only. The suite deletes the invoices it creates.

const email = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;
test.skip(!email || !password, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD");
test.describe.configure({ mode: "serial" });

const created: string[] = [];
let invoiceId = "";
let shareUrl = "";

// The login form allows 5 tries per 15 minutes, so the suite signs in once and reuses the cookie.
let session: Awaited<ReturnType<ReturnType<Page["context"]>["storageState"]>> | null = null;
async function signIn(page: Page) {
  if (session) return page.context().addCookies(session.cookies);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.locator("form").getByRole("button").click();
  await expect(page).toHaveURL(/\/admin$/);
  session = await page.context().storageState();
}

const settle = (page: Page) => page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
const axe = async (page: Page, label: string) => {
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`), label).toEqual([]);
};

test.beforeAll(async () => {
  const url = process.env.E2E_DATABASE_URL;
  if (!url || !/@(localhost|127\.0\.0\.1)[:/]/.test(url)) return;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("delete from rate_limit_hits where key like 'admin-login:%'");
  await client.end();
});

test.afterAll(async ({ browser, baseURL }) => {
  const page = await browser.newPage();
  await signIn(page);
  for (const id of created) await page.request.delete(`/api/admin/invoices/${id}`, { headers: { Origin: baseURL! } });
  await page.close();
});

test("admin invoice API refuses signed-out and cross-site requests", async ({ request, baseURL }) => {
  expect((await request.get("/api/admin/invoices")).status()).toBe(401);
  expect((await request.post("/api/admin/invoices", { data: {}, headers: { Origin: baseURL! } })).status()).toBe(401);
  expect((await request.post("/api/admin/invoices", { data: {}, headers: { Origin: "https://evil.example" } })).status()).toBe(403);
});

test("create: five rows, live totals, save", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/invoices/new");
  await expect(page.getByLabel("Invoice number")).toHaveValue(/^SV-\d{4}-\d{4}$/);
  await expect(page.locator("[id^=row-][id$=-description]")).toHaveCount(5);

  await page.getByLabel("Client name").fill("Acme Bakery");
  await page.locator("#row-0-description").fill("Website design");
  await page.locator("#row-0-quantity").fill("2");
  await page.locator("#row-0-unitPrice").fill("1500");
  await page.locator("#row-1-description").fill("Hosting, 12 months");
  await page.locator("#row-1-quantity").fill("12");
  await page.locator("#row-1-unitPrice").fill("25.50");
  const total = page.getByTestId("invoice-total");
  await expect(total).toHaveText("$3,306.00");

  // 5% off 3,306.00 = 165.30; 10% tax on 3,140.70 = 314.07; total 3,454.77.
  await page.getByLabel("Invoice discount %").fill("5");
  await page.getByLabel("Tax rate %").fill("10");
  await expect(total).toHaveText("$3,454.77");

  // A price without a description is refused next to the row.
  await page.locator("#row-2-unitPrice").fill("10");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#row-2-description-error")).toBeVisible();
  await page.locator("#row-2-unitPrice").fill("");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/invoices\/c[a-z0-9]+$/);
  invoiceId = page.url().split("/").pop()!;
  created.push(invoiceId);

  // The server worked out the same totals.
  const saved = await (await page.request.get(`/api/admin/invoices/${invoiceId}`)).json();
  expect(saved.invoice.totals.total).toBe(345477);
  expect(saved.invoice.items).toHaveLength(2); // empty rows dropped
});

test("the API recalculates and validates, never trusting the browser", async ({ page, baseURL }) => {
  await signIn(page);
  const res = await page.request.post("/api/admin/invoices", {
    headers: { Origin: baseURL! },
    data: {
      number: "", status: "SENT", currency: "XXX", issueDate: "2026-12-10", dueDate: "2026-12-01", clientName: "",
      clientCompany: "", clientEmail: "nope", clientAddress: "", items: [{ description: "", quantity: 1, unitPrice: 100, discountPercent: 0 }],
      discountType: "PERCENT", discountValue: 20000, taxLabel: "", taxRate: 0, shipping: 0, amountPaid: 0, notes: "", paymentDetails: "", total: 1,
    },
  });
  expect(res.status()).toBe(422);
  const fields = (await res.json()).error.fields;
  for (const f of ["number", "currency", "clientName", "clientEmail", "items"]) expect(fields[f], f).toBeTruthy();
});

test("share: drafts stay private, sent invoices open signed out, link off returns 404", async ({ page, browser }) => {
  await signIn(page);
  await page.goto(`/admin/invoices/${invoiceId}`);
  await page.getByRole("button", { name: "Create share link" }).click();
  const box = page.getByLabel(/^Share link/);
  await expect(box).toHaveValue(/\/invoice\/[A-Za-z0-9_-]{43}$/);
  shareUrl = await box.inputValue();

  const visitor = await browser.newContext();
  const guest = await visitor.newPage();
  // Still a draft: not available.
  expect((await guest.request.get(shareUrl)).status()).toBe(404);

  // Mark it Sent and save: now the client can open it.
  await page.getByLabel("Status").selectOption("SENT");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Invoice saved")).toBeVisible();
  await expect.poll(async () => (await guest.request.get(shareUrl)).status()).toBe(200);

  const res = await guest.goto(shareUrl);
  expect(res!.headers()["referrer-policy"]).toBe("no-referrer");
  expect(res!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(guest.locator("h1")).toHaveText("Invoice");
  await expect(guest.getByText("Acme Bakery")).toBeVisible();
  await expect(guest.getByText("$3,454.77")).toBeVisible();
  await expect(guest.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();

  // Print view: only the invoice shows.
  await guest.emulateMedia({ media: "print" });
  await expect(guest.getByRole("button", { name: "Print or save as PDF" })).toBeHidden();
  await expect(guest.locator(".invoice-document")).toBeVisible();
  await guest.emulateMedia({ media: "screen" });

  // No horizontal scroll on a phone, and no axe violations.
  await guest.setViewportSize({ width: 360, height: 800 });
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await guest.setViewportSize({ width: 1280, height: 800 });
  await axe(guest, "share page");

  // Turn the link off: the same address now answers 404 with the plain page.
  await page.getByRole("button", { name: "Turn link off" }).click();
  await expect(page.getByText("Link turned off")).toBeVisible();
  await expect.poll(async () => (await guest.request.get(shareUrl)).status()).toBe(404);
  await guest.goto(shareUrl);
  await expect(guest.locator("h1")).toHaveText("This invoice isn't available");
  await visitor.close();
});

test("duplicate makes a new draft with the next number", async ({ page }) => {
  await signIn(page);
  await page.goto(`/admin/invoices/${invoiceId}`);
  const original = await page.getByLabel("Invoice number").inputValue();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page).not.toHaveURL(new RegExp(`${invoiceId}$`));
  // The previous editor stays mounted but hidden after navigation, so look at the visible one.
  await expect(page.getByLabel("Invoice number").filter({ visible: true })).not.toHaveValue(original);
  created.push(page.url().split("/").pop()!);
  await expect(page.getByLabel("Status").filter({ visible: true })).toHaveValue("DRAFT");
  await expect(page.getByTestId("invoice-total").filter({ visible: true })).toHaveText("$3,454.77");
});

test("list search and filters, and admin pages pass axe", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/invoices?q=acme");
  await expect(page.getByRole("link", { name: /^SV-/ }).first()).toBeVisible();
  await page.goto("/admin/invoices?q=no-such-client");
  await expect(page.getByText("No invoices match.")).toBeVisible();
  await page.goto("/admin/invoices");
  await axe(page, "/admin/invoices");
  await page.goto(`/admin/invoices/${invoiceId}`);
  await axe(page, "editor");
});
