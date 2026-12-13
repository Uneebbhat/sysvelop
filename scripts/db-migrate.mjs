// Applies every Prisma migration (prisma/migrations), then copies the built-in services into the
// database the first time. Idempotent. Prisma owns the whole schema, Better Auth's tables included
// (task.md, Task 0): after upgrading better-auth, check its schema changes and add them as a
// Prisma migration.
// Usage: npm run db:migrate   (reads .env / .env.local if present; a real DATABASE_URL wins)
import { spawnSync } from "node:child_process";
import postgres from "postgres";
import { serviceList } from "../src/content/services.ts";
import { newId } from "../src/lib/id.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (add it to .env.local).");
  process.exit(1);
}

// shell: true so Windows finds npx.cmd. The arguments are fixed, never user input.
const migrate = spawnSync("npx prisma migrate deploy", { stdio: "inherit", shell: true, env: process.env });
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
try {
  // One transaction, so the live site never sees a services table that hasn't been filled yet.
  const seeded = await sql.begin(async (tx) => {
    const claimed = await tx`insert into content_seeds (key) values ('services') on conflict do nothing returning key`;
    if (!claimed.length) return 0;
    for (const { slug, ...data } of serviceList) {
      await tx`
        insert into services (id, slug, data, published) values (${newId()}, ${slug}, ${tx.json(data)}, true)
        on conflict (slug) do nothing
      `;
    }
    return serviceList.length;
  });
  if (seeded) console.log(`Copied ${seeded} services into the database. Edit them in /admin/services.`);
} finally {
  await sql.end();
}
