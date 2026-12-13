# Tasks: Careers, Invoices, Prisma and API

Owner request, 12 December 2026. Work in order: **Task 0 and Task 1 → owner review → Task 2 → owner review → Task 3 → Task 4.**
Every task follows `CLAUDE.md`, `docs/SECURITY.md` and the QA loop in `docs/QA.md`.

All open decisions were answered by the owner on 12 December 2026 (table at the end).

---

## Task 0: Local PostgreSQL (Docker) and Prisma 7 (foundation for Tasks 1 to 3)

Goal: run Postgres locally in Docker, and use Prisma 7 for all new database code.

### 0.1 docker-compose.yml
- [ ] `docker-compose.yml` in the project root with one `postgres` service:
  - Image `postgres:17-alpine`, named volume `sysvelop-pg` so data survives restarts.
  - Port `5432` on localhost only (`127.0.0.1:5432:5432`), so the database is not exposed to the network.
  - User, password and database name read from `.env` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`). Nothing secret in the file.
  - A healthcheck (`pg_isready`), so scripts can wait for the database to be ready.
- [ ] `.env.example`: add the Postgres variables and a local `DATABASE_URL` example (names and placeholders only).
- [ ] npm scripts: `db:up` (`docker compose up -d`), `db:down`, `db:logs`.
- [ ] README: how to start the local database, run migrations and create the admin user.
- Production stays on Neon. Docker is for local development only.

### 0.2 Prisma 7
- [ ] Install `prisma@7` (dev dependency), `@prisma/client@7` and `@prisma/adapter-pg` (Prisma 7 connects through a driver adapter).
- [ ] `prisma.config.ts`: schema path, migrations path, and the database URL. In Prisma 7 the URL lives here, not in `schema.prisma`.
- [ ] `prisma/schema.prisma` with the new `prisma-client` generator, output to `src/generated/prisma` (git-ignored, generated on install and build).
- [ ] `src/lib/prisma.ts`: one shared client per server instance (`server-only`), using the pg adapter. Neon's pooled URL at runtime, the direct URL for migrations (`DIRECT_URL`).
- [ ] Scripts: `prisma:generate`, `prisma:migrate` (dev), `prisma:deploy` (production). `build` runs `prisma generate` first so Vercel builds work.
- [ ] **How far Prisma goes (decided):** Prisma owns the whole database schema. Pull the existing tables into `schema.prisma`, record them as a baseline migration (`0_init`) without changing any data, and make Prisma Migrate the single way the schema changes from now on. `db/schema.sql` is retired. Existing code keeps working on `postgres.js` until it is moved over (contact and testimonials in Task 3). The other options keep two migration systems side by side, which drift apart.
- [x] Better Auth tables (`user`, `session`, `account`, `verification`) are included in the Prisma schema, so Prisma never tries to drop them.
- [x] **Ids are cuids (owner decision, 12 December 2026):** every model uses `@default(cuid())`, the Better Auth models included. Migration `cuid_ids` turns the existing UUID id columns into text in place (existing ids are kept) and drops the database defaults. Older code that still inserts with raw SQL passes `newId()` (`src/lib/id.ts`) until Tasks 3 and 4 move it to Prisma. `case_studies.image_id` stays a UUID (it is not a record id).
- [ ] **Production (owner runs, once):** with `DATABASE_URL` and `DIRECT_URL` set to Neon, `npx prisma migrate resolve --applied 0_init`, then `npm run db:migrate`. After that, every deploy runs `npm run db:migrate`.
- Done when: `npm run db:up` and `npm run prisma:migrate` give a working local database; lint, typecheck and build pass; the existing site and admin still work against it.

### 0.3 API conventions (used by every new endpoint)
New features use Route Handlers under `src/app/api/`, not server actions.
- JSON in and out; Zod validates every request body and query string. Errors return `{ error: { code, message, fields? } }` with the right status (400, 401, 404, 409, 413, 422, 429, 500).
- Admin endpoints live under `/api/admin/*` and check the Better Auth session on every request (401 if not signed in).
- Every request that changes data checks that the `Origin` header matches the site (server actions did this automatically; Route Handlers do not). Requests from other origins get 403.
- Public write endpoints (job applications) use the existing Postgres rate limit (`src/lib/rate-limit.ts`) and a honeypot field.
- Server-rendered pages read data straight from the data layer (`src/lib/*`), not by fetching the site's own API. Browser forms and the admin panel call the API.
- Each endpoint gets Playwright API tests: success, validation error, unauthenticated (admin), wrong origin.

---

## Task 1: Careers page

Goal: a public page that lists job and internship openings. Every listing is created, edited, published and removed from the admin panel.

### 1.1 Data model (Prisma)
`JobListing`
- `id`, `slug` (unique, from the title, editable), `title`
- `kind`: Job | Internship
- `employmentType`: Full-time | Part-time | Contract
- `location`: defaults to "Remote" (the site states Sysvelop is remote-first)
- `summary` (one or two sentences, shown on the list)
- `description` sections: About the role, What you'll do (list), What we're looking for (list), Nice to have (optional list)
- `compensation` (optional; shown only when filled in; never invented)
- `closesAt` (optional date; a listing past this date stops showing automatically)
- `published` (boolean, default false), `position` (sort order), `version` (stops two admin tabs from overwriting each other, like case studies), `createdAt`, `updatedAt`

`JobApplication`
- `id`, `jobId`, `fullName`, `email`, `whatsapp`, `location`, `portfolioUrl`, `linkedinUrl`, `githubUrl` (optional), `coverLetter` (optional), `availability` (optional), CV file (PDF only, up to 4 MB because Vercel caps a request at 4.5 MB, stored in Postgres like case-study images), `status` (New | Reviewed | Shortlisted | Rejected), `createdAt`
- Deleted automatically 12 months after they arrive, the same rule as enquiries (`docs/SECURITY.md` §7)

### 1.2 API
Admin (signed in):
- `GET /api/admin/careers`, `POST /api/admin/careers`
- `GET`, `PATCH`, `DELETE /api/admin/careers/{id}` (PATCH covers publish/unpublish and reordering)
- `GET /api/admin/careers/applications`, `PATCH`, `DELETE /api/admin/careers/applications/{id}`, `GET /api/admin/careers/applications/{id}/cv` (download, sent as an attachment)

Public:
- `GET /api/careers` (published and not closed), `GET /api/careers/{slug}`
- `POST /api/careers/{slug}/applications` (multipart form, rate-limited, honeypot)

Publishing or editing a listing refreshes the public pages straight away (cache tag, same pattern as services and case studies).

### 1.3 Admin panel
- New "Careers" item in the admin sidebar, with a count of new applications (like enquiries).
- Listings table: title, kind, status (Draft / Published / Closed), closing date, applications count; actions to edit, publish, unpublish, delete (with a confirmation).
- Listing form: every field from 1.1, with list fields edited as add/remove rows, a live preview link, and clear validation messages.
- Applications table: filter by listing and status, open a candidate, download their CV, change status, delete.
- Built with the existing shadcn admin components, so it looks like the rest of the dashboard.

### 1.4 Public pages
- **Page structure (decided):** `/careers` lists open roles (title, Job/Internship, type, location, summary), and each role has its own page `/careers/{slug}` that can be shared on LinkedIn and indexed by Google (with `JobPosting` structured data).
- **How people apply (decided):** an application form on each role page. Applications go to the admin panel.
  - Required: Full name, Email, WhatsApp number (with country code), Where you're based (city, country), CV (PDF, up to 4 MB), Portfolio URL, LinkedIn URL.
  - Optional: GitHub URL, Cover letter (shadcn Textarea, up to 4,000 characters), Earliest start date / availability.
  - Required consent checkbox: storing the application to review it, deleted after 12 months.
  - Hidden honeypot field; rate limit of 3 applications per 10 minutes per visitor.
- **No open roles (decided):** `/careers` stays live and shows one short line saying there are no open roles right now, so the footer link never leads nowhere.
- Same visual system as `/workplace-policy`: `PageHero`, one readable column, the contact section at the end.
- Footer: a "Careers" link next to "Workplace policy". Not in the main navigation unless the owner asks.
- Metadata, canonical, Open Graph, and sitemap entries for `/careers` and every published role.
- Rules from `CLAUDE.md`: nothing about the team, its size, founders or internal working style; no invented perks or numbers. Listing text written in the admin panel counts as approved copy, as case studies and services already do. (decided)

### 1.5 Copy for the page itself (approved 12 December 2026)
- Eyebrow: Careers
- Heading: Open roles
- Intro: Job and internship openings at Sysvelop. Every role is remote.
- List labels: Job · Internship · Full-time · Part-time · Contract · Remote · View role
- Empty state: There are no open roles right now.
- Role page labels: About the role · What you'll do · What we're looking for · Nice to have · Apply for this role
- Form (field names from the owner, 12 December 2026): Full name · Email · WhatsApp number · Where are you based? · CV (PDF, up to 4 MB) · Portfolio URL · LinkedIn URL · GitHub URL (optional) · Cover letter (optional) · Earliest start date (optional) · Send application
- Success: Thanks. Your application is in, and we'll be in touch if there's a fit.
- Privacy line: We use your details only to review your application, and delete them after 12 months.
- Meta description (/careers): Job and internship openings at Sysvelop, a remote-first company building websites, apps, and AI automation.

### 1.6 Checks
- [ ] Lint, typecheck, build pass; banned-word grep clean.
- [ ] Playwright: create → publish → appears on `/careers` → unpublish → gone; closed listings hidden; the role page renders; the application form succeeds and validates (bad email, missing CV, non-PDF, too large); the honeypot is silent; the rate limit returns 429; admin endpoints return 401 when signed out and 403 from another origin.
- [ ] axe: zero violations on `/careers`, a role page and the admin screens. One h1, headings in order, no horizontal scroll at 360px.
- [ ] Screenshots at 390 and 1440 px, reviewed. Lighthouse mobile on `/careers`.
- [ ] **Stop for owner review before Task 2.**

---

## Task 2: Invoices

Goal: create invoices in the admin panel and share each one with a client by link. The client sees a clean, printable invoice.

### 2.1 How it works
- **Where invoices are made (decided):** in the admin panel only. Each saved invoice gets a private, unguessable link (`/invoice/{token}`, 32 random bytes) that the client opens without logging in. The link can be turned off or replaced at any time. A public editor page would let anyone produce invoices under the Sysvelop name, so it is not recommended.

### 2.2 Invoice content
- **Header (company details):** Sysvelop logo (`public/brand/logo.png`), company name, email (hello@sysvelop.com), phone number, and optional address. Stored once in settings (`src/content/invoice.ts` or an admin settings screen), not retyped per invoice.
  - Phone: +923390115115 (owner update, 12 December 2026), from `site.phone` in `src/content/site.ts`. No address for now.
- **Invoice details:** invoice number (automatic, e.g. `SV-2026-0001`, editable), issue date, due date, status (Draft / Sent / Paid / Void, admin only).
- **Bill to:** client name, company, email, address (optional).
- **Line items table:** 5 empty rows by default, with buttons to add and remove rows. Columns: #, Description, Quantity, Unit price, Amount. Amount = quantity × unit price, worked out as you type.
- **Totals:** subtotal, then optional discount and tax (e.g. VAT/GST %), then the grand total, all updated as you type.
- **Currency (decided):** a dropdown per invoice of widely used currencies, including PKR: USD, EUR, GBP, AED, SAR, CAD, AUD, PKR, INR, and others in common use. Amounts are formatted for the chosen currency (`Intl.NumberFormat`), including currencies with no minor unit.
- **Fully featured (decided):** per-line discount, invoice-level discount (percentage or fixed amount), tax (percentage, with a label such as VAT, GST or Sales tax), optional shipping or other fees, amount paid / balance due, a PAID / OVERDUE stamp on the client view, duplicate invoice, and a default due date setting (e.g. 14 days).
- **Footer:** payment details (bank / payment link) and notes or terms, both optional free text.
- Money is stored in whole minor units (cents/pence/fils), never as floating-point numbers. One shared `calculateTotals()` function is used by the editor, the API and the client view, and has unit tests (rounding, empty rows, discount larger than the subtotal, zero quantity).

### 2.3 Data model and API
- `Invoice`: number (unique), status, dates, currency, client fields, `items` (array of description/quantity/unit price), discount, tax rate, notes, payment details, `shareToken` (unique, nullable = link off), `version`, timestamps.
- Admin API: `GET`/`POST /api/admin/invoices`, `GET`/`PATCH`/`DELETE /api/admin/invoices/{id}`, `POST /api/admin/invoices/{id}/share` (create or replace the link), `DELETE /api/admin/invoices/{id}/share` (turn it off), `POST /api/admin/invoices/{id}/duplicate`.
- The server recalculates totals itself and never trusts totals sent by the browser.

### 2.4 Admin panel
- "Invoices" in the sidebar: a table (number, client, issue date, due date, total, status) with search and status filter.
- Editor: the full invoice laid out as the client will see it, with editable fields, the live table and totals, Save, Copy share link, Turn link off, Preview, Print, Duplicate, Delete.
- Unsaved changes are flagged before leaving the page.

### 2.5 Client view `/invoice/{token}`
- Read-only, outside the public site layout (no nav, contact form or footer), using the site's fonts and colours.
- "Print / Save as PDF" button (the browser's print dialog), plus print styles: A4 and Letter, no buttons, black text, the table never split mid-row.
- Not indexed: `noindex`, left out of the sitemap, `Referrer-Policy: no-referrer`. A wrong, replaced or turned-off token shows a plain "This invoice isn't available" page (404).
- Draft invoices cannot be opened by link until marked Sent (decided).

### 2.6 Checks
- [ ] Unit tests for `calculateTotals()`; Playwright for create → edit rows → totals update → save → share → open link signed out → print view; link turned off returns 404.
- [ ] axe zero violations, screenshots at 390 and 1440 px, a print-preview screenshot (A4).
- [ ] **Stop for owner review before Task 3.**

---

## Task 3: Move the contact form and testimonials from server actions to the API

Goal: the existing server actions become Route Handlers that follow the 0.3 conventions, with no change in behaviour.

- [ ] `POST /api/contact` replaces `src/app/actions/contact.ts`: same Zod schema, honeypot, 5-per-10-minutes rate limit, newline-injection guard, same success and error messages (`docs/CONTENT.md` §7).
- [ ] `POST /api/testimonials/{token}` replaces `src/app/actions/testimonial.ts`: same token check, consent requirement and limits.
- [ ] Admin testimonial endpoints replace `src/app/admin/testimonial-actions.ts`: list, publish/unpublish, delete, and create/turn off the share link.
- [ ] Both moved to Prisma (enquiries and testimonials tables).
- [ ] `ContactForm` and `TestimonialForm` call the API with `fetch`; loading, success, error and field-error states look exactly as they do now; the form still works with the keyboard and a screen reader.
- [ ] Old action files deleted once nothing uses them.
- [ ] Playwright: every contact-form case in `docs/QA.md` §2 (valid, empty, invalid, honeypot, newline injection, rate limit, wrong origin) and every testimonial case.
- The other admin server actions are Task 4.

---

## Task 4: Move the remaining admin server actions to the API

Owner decision, 12 December 2026. Done after Task 3, same conventions (0.3).

- [ ] Login and logout (`src/app/admin/actions.ts`): `POST /api/admin/session` (sign in, keeps the Postgres login rate limit), `DELETE /api/admin/session` (sign out). Better Auth stays server-side; no `/api/auth` catch-all is mounted (`docs/SECURITY.md`).
- [ ] Enquiries (`src/app/admin/actions.ts`): list, change status, delete under `/api/admin/enquiries`.
- [ ] Services and case studies (`src/app/admin/content-actions.ts`): create, edit, publish, reorder, delete, and the case-study image upload under `/api/admin/services` and `/api/admin/case-studies`, moved to Prisma.
- [ ] The admin screens call the API; the action files are deleted once nothing uses them; `docs/SECURITY.md` updated to describe the API instead of server actions.
- [ ] Playwright for every endpoint (signed out 401, wrong origin 403, validation, conflict 409).

---

## Owner decisions (12 December 2026)

| # | Question | Decision |
|---|----------|----------|
| 1 | How far Prisma goes | Prisma owns the whole schema (baseline migration); `db/schema.sql` retired |
| 2 | Local vs production database | Docker for local development only; Neon in production |
| 3 | Careers page structure | `/careers` list plus a shareable page per role (`/careers/{slug}`) |
| 4 | How people apply | Form on each role page (fields in 1.4); applications in the admin panel |
| 5 | No open roles | Page stays live and says so |
| 6 | Copy | Page copy in 1.5 approved; listing text written in the admin panel counts as approved copy |
| 7 | Where invoices are made | Admin panel only, private share link |
| 8 | Company details on invoices | Phone +923390115115 (also shown in the site footer, contact section and JSON-LD); no address for now |
| 9 | Currency, tax, discount | Currency dropdown of widely used currencies including PKR; tax and discounts; a fully featured invoice generator |
| 10 | Drafts and share links | Drafts can't be opened by link |
| 11 | Other admin server actions | Moved to the API as Task 4 |
