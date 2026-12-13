import { randomBytes } from "node:crypto";
import { expireContentFromApi } from "@/lib/content-cache";
import { adminGuard, notFound, ok, serverError } from "@/lib/api";
import { ID_PATTERN } from "@/lib/id";
import { INVOICES_TAG } from "@/lib/invoices";
import { prisma, prismaCode } from "@/lib/prisma";

type Ctx = RouteContext<"/api/admin/invoices/[id]/share">;

async function idFrom(ctx: Ctx) {
  const { id } = await ctx.params;
  return ID_PATTERN.test(id) ? id : null;
}

/** Turns the share link on, or replaces it: the old link stops working at once. */
export async function POST(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  // 32 random bytes: 43 URL-safe characters, unguessable.
  const shareToken = randomBytes(32).toString("base64url");
  try {
    await prisma().invoice.update({ where: { id }, data: { shareToken }, select: { id: true } });
    expireContentFromApi(INVOICES_TAG);
    return ok({ shareToken });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    console.error("admin: share_invoice_failed");
    return serverError();
  }
}

/** Turns the share link off. */
export async function DELETE(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  try {
    await prisma().invoice.update({ where: { id }, data: { shareToken: null }, select: { id: true } });
    expireContentFromApi(INVOICES_TAG);
    return ok({ ok: true });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    console.error("admin: unshare_invoice_failed");
    return serverError();
  }
}
