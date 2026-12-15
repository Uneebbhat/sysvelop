import { z } from "zod";
import { adminGuard, fail, notFound, ok, readJson, serverError } from "@/lib/api";
import { firstError, templateSchema } from "@/lib/campaign/schema";
import { db } from "@/lib/db";
import { newId } from "@/lib/id";

/** Creates a template, or updates it when the body carries its id. */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const parsed = templateSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail(422, "invalid", firstError(parsed.error));
  const { id, name, subject, body } = parsed.data;
  try {
    const sql = db();
    if (!id) {
      const made = newId();
      await sql`insert into email_templates (id, name, subject, body) values (${made}, ${name}, ${subject}, ${body})`;
      return ok({ id: made }, 201);
    }
    const { count } = await sql`update email_templates set name = ${name}, subject = ${subject}, body = ${body}, updated_at = now() where id = ${id}`;
    return count ? ok({ id }) : notFound();
  } catch {
    console.error("admin: save_template_failed");
    return serverError();
  }
}

export async function DELETE(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const parsed = z.object({ id: z.string().max(40) }).safeParse(await readJson(req));
  if (!parsed.success) return fail(400, "bad_request", "That request wasn't valid.");
  try {
    await db()`delete from email_templates where id = ${parsed.data.id}`;
    return ok({ ok: true });
  } catch {
    console.error("admin: delete_template_failed");
    return serverError();
  }
}
