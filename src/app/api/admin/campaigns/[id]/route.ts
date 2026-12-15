import { z } from "zod";
import { adminGuard, fail, notFound, ok, readJson, serverError } from "@/lib/api";
import { changeCampaign } from "@/lib/campaign/store";
import { db } from "@/lib/db";
import { ID_PATTERN } from "@/lib/id";

const patchSchema = z.object({ action: z.enum(["pause", "resume", "cancel", "retry"]) });

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/campaigns/[id]">) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!ID_PATTERN.test(id)) return notFound();
  const body = patchSchema.safeParse(await readJson(req));
  if (!body.success) return fail(400, "bad_request", "That request wasn't valid.");
  try {
    return (await changeCampaign(db(), id, body.data.action)) ? ok({ ok: true }) : fail(409, "conflict", "The campaign has changed. Reload the page.");
  } catch {
    console.error("admin: change_campaign_failed");
    return serverError();
  }
}
