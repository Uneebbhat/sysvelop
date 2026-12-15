import { adminGuard, fail, ok, readJson, serverError } from "@/lib/api";
import { createSchema, firstError, messageSchema } from "@/lib/campaign/schema";
import { reviewCsv, sameSecret, sendingProblems, testMode, testProof } from "@/lib/campaign/server";
import { TEST_KEY, createCampaign } from "@/lib/campaign/store";
import { db } from "@/lib/db";

/** Queues a campaign. The CSV is checked again here; the browser's preview is never trusted. */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const raw = await readJson(req);
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return fail(422, "invalid", firstError(parsed.error));
  const message = messageSchema.safeParse(raw);
  if (!message.success) return fail(422, "invalid", firstError(message.error));
  const problems = sendingProblems();
  if (problems.length) return fail(409, "sending_off", problems.join(" "));

  const { csv, mapping, includeEmailed, name, testProof: proof } = parsed.data;
  const requestKey = (testMode() ? TEST_KEY : "") + parsed.data.requestKey;
  const { subject, body } = message.data;
  if (!sameSecret(proof, testProof(subject, body))) return fail(409, "not_tested", "Send a test of this exact message to yourself first.");

  try {
    const sql = db();
    // A repeated request (double click, retry) gets the campaign it already made.
    const [existing] = await sql<{ id: string }[]>`select id from campaigns where request_key = ${requestKey}`;
    if (existing) return ok({ id: existing.id });
    const review = await reviewCsv(csv, mapping, includeEmailed);
    if ("error" in review) return fail(422, "invalid", review.error!);
    if (!review.valid.length) return fail(422, "invalid", "No rows can be sent to.");
    return ok({ id: await createCampaign(sql, { requestKey, name, subject, body, leads: review.valid }) }, 201);
  } catch {
    console.error("admin: create_campaign_failed");
    return serverError();
  }
}
