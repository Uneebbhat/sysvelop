import { adminGuard, fail, ok, readJson, serverError } from "@/lib/api";
import { isEmail } from "@/lib/campaign/csv";
import { suppress } from "@/lib/campaign/store";
import { db } from "@/lib/db";

/** Adds an address by hand, e.g. someone who replied "stop". */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const body = (await readJson(req)) as { email?: unknown } | undefined;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isEmail(email)) return fail(422, "invalid", "Enter a valid email address.");
  try {
    await suppress(db(), email, "added by hand");
    return ok({ ok: true }, 201);
  } catch {
    console.error("admin: suppress_failed");
    return serverError();
  }
}
