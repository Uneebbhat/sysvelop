import { DEFAULT_DUE_DAYS } from "@/content/invoice";
import { expireContentFromApi } from "@/lib/content-cache";
import { adminGuard, notFound, ok, serverError } from "@/lib/api";
import { ID_PATTERN } from "@/lib/id";
import { INVOICES_TAG, nextInvoiceNumber } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";

/** Copies an invoice as a new draft: new number, today's dates, nothing paid, no share link. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/invoices/[id]/duplicate">) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!ID_PATTERN.test(id)) return notFound();

  try {
    const s = await prisma().invoice.findUnique({ where: { id } });
    if (!s) return notFound();
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
    const copy = await prisma().invoice.create({
      data: {
        number: await nextInvoiceNumber(),
        status: "DRAFT",
        currency: s.currency,
        issueDate: today,
        dueDate: new Date(today.getTime() + DEFAULT_DUE_DAYS * 86_400_000),
        clientName: s.clientName,
        clientCompany: s.clientCompany,
        clientEmail: s.clientEmail,
        clientAddress: s.clientAddress,
        items: s.items ?? [],
        discountType: s.discountType,
        discountValue: s.discountValue,
        taxLabel: s.taxLabel,
        taxRate: s.taxRate,
        shipping: s.shipping,
        notes: s.notes,
        paymentDetails: s.paymentDetails,
      },
      select: { id: true },
    });
    expireContentFromApi(INVOICES_TAG);
    return ok({ id: copy.id }, 201);
  } catch {
    console.error("admin: duplicate_invoice_failed");
    return serverError();
  }
}
