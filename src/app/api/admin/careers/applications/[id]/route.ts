import { z } from "zod";
import { adminGuard, fail, notFound, ok, readJson, serverError } from "@/lib/api";
import { getApplication } from "@/lib/careers";
import { APPLICATION_STATUSES } from "@/lib/careers-schema";
import { ID_PATTERN } from "@/lib/id";
import { prisma, prismaCode } from "@/lib/prisma";

type Ctx = RouteContext<"/api/admin/careers/applications/[id]">;

async function idFrom(ctx: Ctx) {
  const { id } = await ctx.params;
  return ID_PATTERN.test(id) ? id : null;
}

export async function GET(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  const application = id ? await getApplication(id) : null;
  return application ? ok({ application }) : notFound();
}

/** Body: { status: "NEW" | "REVIEWED" | "SHORTLISTED" | "REJECTED" }. */
export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  const body = z.object({ status: z.enum(APPLICATION_STATUSES) }).safeParse(await readJson(req));
  if (!body.success) return fail(400, "bad_request", "That request wasn't valid.");
  try {
    await prisma().jobApplication.update({ where: { id }, data: { status: body.data.status }, select: { id: true } });
    return ok({ ok: true });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    console.error("admin: update_application_failed");
    return serverError();
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  try {
    await prisma().jobApplication.delete({ where: { id }, select: { id: true } });
    return ok({ ok: true });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    console.error("admin: delete_application_failed");
    return serverError();
  }
}
