import { adminGuard, fail, ok } from "@/lib/api";
import { listApplications } from "@/lib/careers";

/** Every application, newest first, without the CV files. */
export async function GET(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const applications = await listApplications();
  return applications ? ok({ applications }) : fail(503, "not_migrated", "Run npm run db:migrate first.");
}
