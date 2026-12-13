import { test, expect, type Page, type APIRequestContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import pg from "pg";

// Careers (task.md, Task 1 §1.6). Needs a signed-in admin:
//   E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD  an admin on the server under test
//   E2E_DATABASE_URL                     optional, localhost only: clears apply rate-limit hits first
// Run against a local database only. The suite creates and deletes its own roles.

const email = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;
test.skip(!email || !password, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD");
test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const role = {
  title: `QA Frontend Developer ${stamp}`,
  slug: `qa-frontend-developer-${stamp}`,
  kind: "JOB",
  employmentType: "FULL_TIME",
  location: "Remote",
  summary: "Build fast, accessible pages for small businesses.",
  about: "You will build marketing sites and booking flows.\n\nYou will work with the design system.",
  responsibilities: ["Build pages from designs"],
  requirements: ["Two years of React"],
  niceToHave: [],
  compensation: "",
  closesAt: "",
  published: false,
};
const closedSlug = `qa-closed-role-${stamp}`;
const created: string[] = [];

type FilePayload = { name: string; mimeType: string; buffer: Buffer };
const pdf: FilePayload = { name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n") };
const fields: Record<string, string> = {
  fullName: "Test Applicant",
  email: "applicant@example.test",
  whatsapp: "+44 7700 900123",
  location: "London, UK",
  portfolioUrl: "https://example.test/work",
  linkedinUrl: "https://www.linkedin.com/in/test-applicant",
  githubUrl: "",
  coverLetter: "",
  availability: "Two weeks",
  consent: "on",
};

// The login form allows 5 tries per 15 minutes, so the suite signs in once and reuses the cookie.
let session: Awaited<ReturnType<ReturnType<Page["context"]>["storageState"]>> | null = null;

async function signIn(page: Page) {
  if (session) {
    await page.context().addCookies(session.cookies);
    return;
  }
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.locator("form").getByRole("button").click();
  await expect(page).toHaveURL(/\/admin$/);
  session = await page.context().storageState();
}

/** Admin API calls from the test runner: same cookies as the page, plus our own Origin. */
function admin(page: Page, baseURL: string) {
  const headers = { Origin: baseURL };
  return {
    post: (url: string, data: unknown) => page.request.post(url, { data, headers }),
    patch: (url: string, data: unknown) => page.request.patch(url, { data, headers }),
    del: (url: string) => page.request.delete(url, { headers }),
  };
}

function apply(request: APIRequestContext, baseURL: string, slug: string, overrides: Record<string, string | FilePayload> = {}) {
  return request.post(`/api/careers/${slug}/applications`, {
    headers: { Origin: baseURL },
    multipart: { ...fields, cv: pdf, ...overrides },
  });
}

/** Clears the apply rate-limit window so a test can assert the limit from a clean slate (localhost only). */
async function clearApplyLimit() {
  const url = process.env.E2E_DATABASE_URL;
  if (!url || !/@(localhost|127\.0\.0\.1)[:/]/.test(url)) return;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("delete from rate_limit_hits where key like 'apply:%'");
  await client.end();
}

test.beforeAll(async () => {
  const url = process.env.E2E_DATABASE_URL;
  if (!url || !/@(localhost|127\.0\.0\.1)[:/]/.test(url)) return;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("delete from rate_limit_hits where key like 'apply:%' or key like 'admin-login:%'");
  await client.end();
});

test.afterAll(async ({ browser, baseURL }) => {
  const page = await browser.newPage();
  await signIn(page);
  for (const id of created) await admin(page, baseURL!).del(`/api/admin/careers/${id}`);
  await page.close();
});

test("admin API refuses signed-out and cross-site requests", async ({ request, baseURL }) => {
  expect((await request.get("/api/admin/careers")).status()).toBe(401);
  expect((await request.get("/api/admin/careers/applications")).status()).toBe(401);
  expect((await request.post("/api/admin/careers", { data: role, headers: { Origin: baseURL! } })).status()).toBe(401);
  expect((await request.post("/api/admin/careers", { data: role, headers: { Origin: "https://evil.example" } })).status()).toBe(403);
});

test("the careers page renders", async ({ page }) => {
  await page.goto("/careers");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByText(role.title)).toHaveCount(0);
});

test("create, publish, appear, unpublish, disappear", async ({ page, baseURL }) => {
  await signIn(page);
  const api = admin(page, baseURL!);

  // Create through the editor, as a draft.
  await page.goto("/admin/careers/new");
  await page.getByLabel("Title", { exact: true }).fill(role.title);
  await expect(page.getByLabel("Page address")).toHaveValue(role.slug);
  await page.getByLabel("Summary", { exact: true }).fill(role.summary);
  await page.getByLabel("About the role").fill(role.about);
  await page.getByLabel("Responsibility 1", { exact: true }).fill(role.responsibilities[0]);
  await page.getByLabel("Requirement 1", { exact: true }).fill(role.requirements[0]);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/admin\/careers$/);
  await expect(page.getByRole("link", { name: role.title, exact: true })).toBeVisible();

  const list = await (await page.request.get("/api/admin/careers")).json();
  const id = list.listings.find((l: { slug: string }) => l.slug === role.slug).id as string;
  created.push(id);

  // A draft is not public, and its link does not open.
  expect(await (await page.request.get("/careers")).text()).not.toContain(role.title);
  expect((await page.request.get(`/careers/${role.slug}`)).status()).toBe(404);

  // Publish from the list.
  await page.getByRole("button", { name: `Publish ${role.title}` }).click();
  await expect(page.getByRole("button", { name: `Unpublish ${role.title}` })).toBeVisible();
  await expect.poll(async () => (await page.request.get("/careers")).text()).toContain(role.title);

  // The role page has its own shareable address.
  await page.goto("/careers");
  await page.getByRole("link", { name: role.title }).click();
  await expect(page).toHaveURL(new RegExp(`/careers/${role.slug}$`));
  await expect(page.locator("h1:visible")).toHaveText(role.title);
  await expect(page.locator("#apply-heading:visible")).toBeVisible();

  // A taken address is refused on the field.
  const dup = await api.post("/api/admin/careers", { ...role, title: "Another" });
  expect(dup.status()).toBe(422);
  expect((await dup.json()).error.fields.slug).toBeTruthy();

  // Unpublish: gone from the list and the role page.
  expect((await api.patch(`/api/admin/careers/${id}`, { action: "publish", published: false })).status()).toBe(200);
  await expect.poll(async () => (await page.request.get("/careers")).text()).not.toContain(role.title);
  await expect.poll(async () => (await page.request.get(`/careers/${role.slug}`)).status()).toBe(404);

  // Republish for the application tests.
  expect((await api.patch(`/api/admin/careers/${id}`, { action: "publish", published: true })).status()).toBe(200);
  await expect.poll(async () => (await page.request.get(`/careers/${role.slug}`)).status()).toBe(200);
});

test("a role past its last day is hidden and refuses applications", async ({ page, baseURL }) => {
  await signIn(page);
  const title = `QA Closed ${stamp}`;
  const res = await admin(page, baseURL!).post("/api/admin/careers", { ...role, title, slug: closedSlug, closesAt: "2020-01-01", published: true });
  expect(res.status()).toBe(201);
  created.push((await res.json()).id);
  await expect.poll(async () => (await page.request.get("/careers")).text()).not.toContain(title);
  expect((await page.request.get(`/careers/${closedSlug}`)).status()).toBe(404);
  expect((await apply(page.request, baseURL!, closedSlug)).status()).toBe(404);
});

test("the apply endpoint validates fields and the file", async ({ request, baseURL }) => {
  const check = async (overrides: Record<string, string | FilePayload>, field: string, status = 422) => {
    const res = await apply(request, baseURL!, role.slug, overrides);
    expect(res.status(), field).toBe(status);
    if (status === 422) expect((await res.json()).error.fields[field], field).toBeTruthy();
  };
  await check({ email: "not-an-email" }, "email");
  await check({ whatsapp: "0300 123" }, "whatsapp");
  await check({ linkedinUrl: "https://example.test/me" }, "linkedinUrl");
  await check({ portfolioUrl: "javascript:alert(1)" }, "portfolioUrl");
  await check({ consent: "" }, "consent");
  await check({ cv: { name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") } }, "cv");
  // Just over the 4 MB limit: a field error. Far over: refused before the body is read.
  await check({ cv: { ...pdf, buffer: Buffer.concat([pdf.buffer, Buffer.alloc(4 * 1024 * 1024)]) } }, "cv");
  await check({ cv: { ...pdf, buffer: Buffer.concat([pdf.buffer, Buffer.alloc(5 * 1024 * 1024)]) } }, "cv", 413);
  // No Origin header: refused as cross-site.
  expect((await request.post(`/api/careers/${role.slug}/applications`, { multipart: { ...fields, cv: pdf } })).status()).toBe(403);
});

test("the form shows field errors, then sends an application", async ({ page }) => {
  await page.goto(`/careers/${role.slug}`);
  const submit = page.getByRole("button", { name: "Send application" });

  // Nothing filled: the browser-side check stops on the CV first.
  await submit.click();
  await expect(page.locator("#apply-cv-error")).toBeVisible();
  await expect(page.locator("#apply-cv")).toBeFocused();

  await page.locator("#apply-fullName").fill(fields.fullName);
  await page.locator("#apply-email").fill("bad");
  await page.locator("#apply-whatsapp").fill(fields.whatsapp);
  await page.locator("#apply-location").fill(fields.location);
  await page.locator("#apply-cv").setInputFiles(pdf);
  await page.locator("#apply-portfolioUrl").fill(fields.portfolioUrl);
  await page.locator("#apply-linkedinUrl").fill(fields.linkedinUrl);
  await page.locator("#apply-consent").check();
  await submit.click();
  // The server's field error comes back next to the field.
  await expect(page.locator("#apply-email-error")).toBeVisible();
  await expect(page.locator("#apply-email")).toBeFocused();

  await page.locator("#apply-email").fill(fields.email);
  await submit.click();
  await expect(page.locator("#apply p[role=status]")).toBeVisible();
});

test("the application reaches the admin, with its CV", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/careers/applications?status=NEW");
  await page.getByRole("link", { name: fields.fullName }).first().click();
  await expect(page.getByRole("heading", { name: fields.fullName })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CV" }).click();
  expect((await download).suggestedFilename()).toBe("cv.pdf");

  await page.getByLabel("Status", { exact: true }).selectOption("SHORTLISTED");
  await expect(page.getByText("Marked as shortlisted")).toBeVisible();
});

test("the honeypot is silent and the rate limit answers 429", async ({ request, baseURL }) => {
  // Start from a clean window so this doesn't depend on how many earlier tests applied.
  await clearApplyLimit();
  // Honeypot: looks like success, stores nothing, and doesn't count towards the limit.
  expect((await apply(request, baseURL!, role.slug, { website: "spam.example" })).status()).toBe(201);
  // Limit is 3 per window: three real applications succeed, the fourth is refused.
  expect((await apply(request, baseURL!, role.slug)).status()).toBe(201);
  expect((await apply(request, baseURL!, role.slug)).status()).toBe(201);
  expect((await apply(request, baseURL!, role.slug)).status()).toBe(201);
  expect((await apply(request, baseURL!, role.slug)).status()).toBe(429);
});

test("pages pass axe, keep headings in order and fit 360px", async ({ page }) => {
  const settle = () => page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  for (const path of ["/careers", `/careers/${role.slug}`]) {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(path);
    await settle();
    await expect(page.locator("h1")).toHaveCount(1);
    const levels = await page.locator("h1, h2, h3, h4, h5, h6").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], path).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    await page.setViewportSize({ width: 1280, height: 800 });
    await settle();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }

  await signIn(page);
  for (const path of ["/admin/careers", "/admin/careers/new", "/admin/careers/applications"]) {
    await page.goto(path);
    await settle();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
  }
});
