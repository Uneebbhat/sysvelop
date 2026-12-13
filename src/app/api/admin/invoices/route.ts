import { expireContentFromApi } from "@/lib/content-cache";
import { adminGuard, fail, invalid, ok, readJson, serverError } from "@/lib/api";
import { zodFieldErrors } from "@/lib/careers-schema";
import { invoiceSchema } from "@/lib/invoice-schema";
import { INVOICES_TAG, NUMBER_TAKEN, invoiceData, listInvoices, totalsOf } from "@/lib/invoices";
import { prisma, prismaCode } from "@/lib/prisma";

/** Every invoice, newest first, with its totals. */
export async function GET(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const invoices = await listInvoices();
  if (!invoices) return fail(503, "not_migrated", "Run npm run db:migrate first.");
  return ok({ invoices: invoices.map((i) => ({ ...i, totals: totalsOf(i) })) });
}

/** Creates an invoice. Body: the invoice fields (see invoiceSchema). */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const parsed = invoiceSchema.safeParse(await readJson(req));
  if (!parsed.success) return invalid(zodFieldErrors(parsed.error));
  try {
    const { id } = await prisma().invoice.create({ data: invoiceData(parsed.data), select: { id: true } });
    expireContentFromApi(INVOICES_TAG);
    return ok({ id }, 201);
  } catch (e) {
    if (prismaCode(e) === "P2002") return invalid(NUMBER_TAKEN);
    console.error("admin: create_invoice_failed");
    return serverError();
  }
}
