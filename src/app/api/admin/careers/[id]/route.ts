import { z } from "zod";
import { adminGuard, fail, invalid, notFound, ok, readJson, serverError } from "@/lib/api";
import { CAREERS_TAG, SLUG_TAKEN, getListing, listingData } from "@/lib/careers";
import { listingSchema, zodFieldErrors } from "@/lib/careers-schema";
import { expireContentFromApi } from "@/lib/content-cache";
import { ID_PATTERN } from "@/lib/id";
import { prisma, prismaCode } from "@/lib/prisma";

type Ctx = RouteContext<"/api/admin/careers/[id]">;

const CONFLICT = "This role was changed in another tab. Copy your edits, then reload the page.";

// One PATCH endpoint, three kinds of change, told apart by "action".
const patchSchema = z.discriminatedUnion("action", [
  // A full edit must say which version it was based on, so two tabs can't overwrite each other.
  z.object({ action: z.literal("save"), version: z.number().int().nonnegative(), listing: z.unknown() }),
  z.object({ action: z.literal("publish"), published: z.boolean() }),
  z.object({ action: z.literal("move"), direction: z.enum(["up", "down"]) }),
]);

async function idFrom(ctx: Ctx) {
  const { id } = await ctx.params;
  return ID_PATTERN.test(id) ? id : null;
}

export async function GET(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  const listing = id ? await getListing(id) : null;
  return listing ? ok({ listing }) : notFound();
}

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  const body = patchSchema.safeParse(await readJson(req));
  if (!body.success) return fail(400, "bad_request", "That request wasn't valid.");

  try {
    const db = prisma();
    const change = body.data;

    if (change.action === "save") {
      const parsed = listingSchema.safeParse(change.listing);
      if (!parsed.success) return invalid(zodFieldErrors(parsed.error));
      const { count } = await db.jobListing.updateMany({
        where: { id, version: change.version },
        data: { ...listingData(parsed.data), version: { increment: 1 } },
      });
      if (!count) return (await getListing(id)) ? fail(409, "conflict", CONFLICT) : notFound();
    } else if (change.action === "publish") {
      await db.jobListing.update({ where: { id }, data: { published: change.published, version: { increment: 1 } }, select: { id: true } });
    } else {
      // Swap positions with the neighbour above or below, in one transaction.
      const moved = await db.$transaction(async (tx) => {
        const current = await tx.jobListing.findUnique({ where: { id }, select: { position: true } });
        if (!current) return null;
        const up = change.direction === "up";
        const neighbour = await tx.jobListing.findFirst({
          where: { position: up ? { lt: current.position } : { gt: current.position } },
          orderBy: { position: up ? "desc" : "asc" },
          select: { id: true, position: true },
        });
        if (!neighbour) return true; // already at the end
        await tx.jobListing.update({ where: { id: neighbour.id }, data: { position: current.position } });
        await tx.jobListing.update({ where: { id }, data: { position: neighbour.position } });
        return true;
      });
      if (!moved) return notFound();
    }

    expireContentFromApi(CAREERS_TAG);
    return ok({ ok: true });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    if (prismaCode(e) === "P2002") return invalid(SLUG_TAKEN);
    console.error("admin: update_listing_failed");
    return serverError();
  }
}

/** Deletes the listing and, with it, every application to it. */
export async function DELETE(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  try {
    await prisma().jobListing.delete({ where: { id }, select: { id: true } });
    expireContentFromApi(CAREERS_TAG);
    return ok({ ok: true });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    console.error("admin: delete_listing_failed");
    return serverError();
  }
}
