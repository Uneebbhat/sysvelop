import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

// One Prisma Client per server instance (task.md, Task 0). Prisma 7 connects through the pg
// driver adapter; on Neon, DATABASE_URL is the pooled connection string.

function createPrisma() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, max: 5, idleTimeoutMillis: 20_000 }),
    // CV files are large: never loaded unless a query asks for them with `omit: { cv: false }`.
    omit: { jobApplication: { cv: true } },
  });
}

declare global {
  var __prisma: ReturnType<typeof createPrisma> | undefined;
}

/** Created on first use, so builds and pages without a database never connect. */
export function prisma() {
  globalThis.__prisma ??= createPrisma();
  return globalThis.__prisma;
}

/** Prisma's error code (P2002 unique clash, P2025 record not found, P2021 missing table), if any. */
export function prismaCode(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError ? e.code : undefined;
}

/** The table doesn't exist yet: `npm run db:migrate` hasn't been run for this feature. */
export function isTableMissing(e: unknown) {
  return prismaCode(e) === "P2021";
}

/** Resolves to null when there is no database yet (no DATABASE_URL, or not migrated). Other errors throw. */
export async function ifMigratedPrisma<T>(read: () => Promise<T>): Promise<T | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    return await read();
  } catch (e) {
    if (isTableMissing(e)) return null;
    throw e;
  }
}
