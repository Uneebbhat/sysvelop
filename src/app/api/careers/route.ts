import { ok } from "@/lib/api";
import { readOpenRoles } from "@/lib/careers";

/** Published roles that are still open. */
export async function GET() {
  return ok({ roles: await readOpenRoles() });
}
