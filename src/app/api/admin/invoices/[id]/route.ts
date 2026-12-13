import { z } from "zod";
import { expireContentFromApi } from "@/lib/content-cache";
import { adminGuard, fail, invalid, notFound, ok, readJson, serverError } from "@/lib/api";
import { zodFieldErrors } from "@/lib/careers-schema";
import { ID_PATTERN } from "@/lib/id";
import { INVOICE_STATUSES, invoiceSchema } from "@/lib/invoice-schema";
import { INVOICES_TAG, NUMBER_TAKEN, getInvoice, invoiceData, totalsOf } from "@/lib/invoices";
import { prisma, prismaCode } from "@/lib/prisma";

type Ctx = RouteContext<"/api/admin/invoices/[id]">;

const CONFLICT = "This invoice was changed in another tab. Copy your edits, then reload the page.";

const patchSchema = z.discriminatedUnion("action", [
  // A full edit names the version it was based on, so two tabs can't overwrite each other.
  z.object({ action: z.literal("save"), version: z.number().int().nonnegative(), invoice: z.unknown() }),
  z.object({ action: z.literal("status"), status: z.enum(INVOICE_STATUSES) }),
]);

async function idFrom(ctx: Ctx) {
  const { id } = await ctx.params;
  return ID_PATTERN.test(id) ? id : null;
}

export async function GET(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  const invoice = id ? await getInvoice(id) : null;
  return invoice ? ok({ invoice: { ...invoice, totals: totalsOf(invoice) } }) : notFound();
}

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  const body = patchSchema.safeParse(await readJson(req));
  if (!body.success) return fail(400, "bad_request", "That request wasn't valid.");

  try {
    const change = body.data;
    if (change.action === "save") {
      const parsed = invoiceSchema.safeParse(change.invoice);
      if (!parsed.success) return invalid(zodFieldErrors(parsed.error));
      const { count } = await prisma().invoice.updateMany({
        where: { id, version: change.version },
        data: { ...invoiceData(parsed.data), version: { increment: 1 } },
      });
      if (!count) return (await getInvoice(id)) ? fail(409, "conflict", CONFLICT) : notFound();
    } else {
      await prisma().invoice.update({ where: { id }, data: { status: change.status, version: { increment: 1 } }, select: { id: true } });
    }
    expireContentFromApi(INVOICES_TAG);
    return ok({ ok: true });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    if (prismaCode(e) === "P2002") return invalid(NUMBER_TAKEN);
    console.error("admin: update_invoice_failed");
    return serverError();
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const id = await idFrom(ctx);
  if (!id) return notFound();
  try {
    await prisma().invoice.delete({ where: { id }, select: { id: true } });
    expireContentFromApi(INVOICES_TAG);
    return ok({ ok: true });
  } catch (e) {
    if (prismaCode(e) === "P2025") return notFound();
    console.error("admin: delete_invoice_failed");
    return serverError();
  }
}
