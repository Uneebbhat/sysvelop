// Prisma CLI config (Prisma 7: the database URL lives here, not in schema.prisma).
// Env files load like Next.js: .env.local wins over .env, and real environment variables win
// over both (process.loadEnvFile never overwrites a variable that is already set).
import { defineConfig } from "prisma/config";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // The file is optional.
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  // The one-time content seed runs from `npm run db:migrate` (scripts/db-migrate.mjs).
  migrations: { path: "prisma/migrations" },
  // Migrations need a direct (unpooled) connection on Neon; locally both are the same URL.
  // Not required for `prisma generate`, so builds work without a database.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
});
