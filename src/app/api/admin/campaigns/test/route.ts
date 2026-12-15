import { z } from "zod";
import { adminGuard, fail, ok, readJson, serverError } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { createMailer } from "@/lib/campaign/mailer";
import { firstError, messageSchema } from "@/lib/campaign/schema";
import { mailSettings, testProof } from "@/lib/campaign/server";
import { buildMessage } from "@/lib/campaign/template";

const sample = z.object({ name: z.string().trim().min(1).max(100), companyName: z.string().trim().min(1).max(120) });

/** Sends one copy to the signed-in admin's own address, never to a lead. */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const raw = (await readJson(req)) as { subject?: unknown; body?: unknown; lead?: unknown } | undefined;
  const message = messageSchema.safeParse(raw);
  if (!message.success) return fail(422, "invalid", firstError(message.error));
  const lead = sample.safeParse(raw?.lead);
  if (!lead.success) return fail(422, "invalid", "Upload a file first, so the test has a real name and company.");

  const session = await getSession();
  if (!session) return fail(401, "unauthorized", "Sign in again.");
  const to = session.user.email;
  const { smtp, sender } = mailSettings();
  if (!smtp.password && smtp.host !== "localhost") return fail(503, "not_configured", "SMTP_PASSWORD is not set on this server.");

  try {
    const built = buildMessage(message.data, { ...lead.data, email: to }, "test", {
      ...sender,
      postalAddress: sender.postalAddress || "[Postal address not set yet]",
    });
    const mailer = createMailer(smtp);
    await mailer.verify();
    await mailer.send(built);
    return ok({ to, proof: testProof(message.data.subject, message.data.body) });
  } catch (e) {
    const { code, command, message: reason } = e as { code?: string; command?: string; message?: string };
    // Codes only in the log; the full reason goes to the signed-in admin.
    console.error("admin: test_email_failed", code ?? "", command ?? "");
    if (code === "EAUTH") return fail(502, "smtp", "SMTP sign-in failed. Check SMTP_USER and SMTP_PASSWORD.");
    return code ? fail(502, "smtp", `The test could not be sent (${code}): ${String(reason).slice(0, 200)}`) : serverError();
  }
}
