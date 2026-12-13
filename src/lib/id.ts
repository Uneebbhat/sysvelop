import { randomBytes } from "node:crypto";

// Record ids are cuids (owner decision, 12 December 2026): Prisma's @default(cuid()) fills them in
// for Prisma queries. Older code that still inserts with raw SQL uses newId() instead.
// shortcut: cuid-shaped, not Prisma's exact algorithm; drop once Tasks 3 and 4 move every insert to Prisma.
// No path aliases or Next.js imports: scripts/db-migrate.mjs runs this file directly.

/** A new collision-resistant id: "c", the time in base 36, then 16 random base-36 characters. */
export function newId() {
  const random = [...randomBytes(16)].map((b) => (b % 36).toString(36)).join("");
  return `c${Date.now().toString(36)}${random}`;
}

/** Existing rows keep their UUIDs; new rows get cuids. Both match this pattern. */
export const ID_PATTERN = /^[a-z0-9-]{20,40}$/;
