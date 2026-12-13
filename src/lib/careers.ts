import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { ApplicationStatus, EmploymentType, JobKind } from "@/generated/prisma/client";
import { careers } from "@/content/careers";
import type { ListingData } from "./careers-schema";
import { ifMigratedPrisma, prisma } from "./prisma";

// Careers reads (task.md, Task 1). Public reads are cached, so the pages stay static; every admin
// change expires CAREERS_TAG (src/app/api/admin/careers/**).

export const CAREERS_TAG = "content:careers";

export type Role = {
  id: string;
  slug: string;
  title: string;
  kind: JobKind;
  employmentType: EmploymentType;
  location: string;
  summary: string;
  about: string;
  responsibilities: string[];
  requirements: string[];
  niceToHave: string[];
  compensation: string;
  /** Last day applications are accepted, YYYY-MM-DD, or null. */
  closesAt: string | null;
  createdAt: string;
};

const day = (d: Date) => d.toISOString().slice(0, 10);

/** "Job · Full-time · Remote" */
export function roleMeta(role: Pick<Role, "kind" | "employmentType" | "location">) {
  return [careers.kinds[role.kind], careers.employmentTypes[role.employmentType], role.location].join(" · ");
}

/** "2026-12-31" → "31 December 2026" (a calendar date, so no time zone shift). */
export function formatDay(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

/** Open on its closing day; closed from the next (UTC) day. */
export function isOpen(closesAt: string | null, today = day(new Date())) {
  return closesAt === null || closesAt >= today;
}

const roleFields = {
  id: true,
  slug: true,
  title: true,
  kind: true,
  employmentType: true,
  location: true,
  summary: true,
  about: true,
  responsibilities: true,
  requirements: true,
  niceToHave: true,
  compensation: true,
  closesAt: true,
  createdAt: true,
} as const;

type RoleRow = { closesAt: Date | null; createdAt: Date } & Omit<Role, "closesAt" | "createdAt">;
const toRole = (r: RoleRow): Role => ({ ...r, closesAt: r.closesAt ? day(r.closesAt) : null, createdAt: r.createdAt.toISOString() });

/**
 * Published roles that are still open, in admin order. The closing date is checked when the cache
 * fills, so a role can show for up to an hour past its last day; the apply endpoint checks live.
 */
export async function readOpenRoles(): Promise<Role[]> {
  "use cache";
  cacheTag(CAREERS_TAG);
  const rows = await ifMigratedPrisma(() =>
    prisma().jobListing.findMany({ where: { published: true }, orderBy: { position: "asc" }, select: roleFields }),
  );
  // Short life while the tables are missing, so a later migration shows up without a redeploy.
  if (rows) cacheLife("hours");
  else cacheLife("minutes");
  return (rows ?? []).map(toRole).filter((r) => isOpen(r.closesAt));
}

/** Live check for the apply endpoint: published and not past its closing date. */
export async function findOpenRole(slug: string) {
  const row = await prisma().jobListing.findFirst({ where: { slug, published: true }, select: { id: true, closesAt: true } });
  return row && isOpen(row.closesAt ? day(row.closesAt) : null) ? row : null;
}

export const SLUG_TAKEN = { slug: "Another role already uses this address." };

/** Validated admin input → database values. The closing date is stored as a calendar date. */
export function listingData({ closesAt, ...rest }: ListingData) {
  return { ...rest, closesAt: closesAt ? new Date(`${closesAt}T00:00:00Z`) : null };
}

// Admin reads below: never cached. Callers must check the session first.

/** null means the tables don't exist yet. */
export function listListings() {
  return ifMigratedPrisma(() =>
    prisma().jobListing.findMany({
      orderBy: { position: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        kind: true,
        employmentType: true,
        published: true,
        closesAt: true,
        _count: { select: { applications: true } },
      },
    }),
  );
}

export function getListing(id: string) {
  return prisma().jobListing.findUnique({ where: { id } });
}

/** null means the tables don't exist yet. The CV bytes are never loaded here. */
export function listApplications() {
  return ifMigratedPrisma(() =>
    prisma().jobApplication.findMany({
      orderBy: { createdAt: "desc" },
      include: { job: { select: { id: true, title: true, slug: true } } },
    }),
  );
}

export function getApplication(id: string) {
  return prisma().jobApplication.findUnique({ where: { id }, include: { job: { select: { id: true, title: true, slug: true } } } });
}

export async function countNewApplications() {
  return (await ifMigratedPrisma(() => prisma().jobApplication.count({ where: { status: "NEW" satisfies ApplicationStatus } }))) ?? 0;
}
