import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Invoice as InvoiceRow } from "@/generated/prisma/client";
import { calculateTotals, type LineItem } from "./invoice-math";
import type { InvoiceData, InvoiceStatusValue } from "./invoice-schema";
import { ifMigratedPrisma, prisma } from "./prisma";

// Invoice reads and writes (task.md, Task 2). Admin reads are never cached; the share-link read is,
// under INVOICES_TAG. BigInt money becomes plain numbers here (exact up to 9e15).

export type Invoice = Omit<InvoiceRow, "issueDate" | "dueDate" | "items" | "discountValue" | "shipping" | "amountPaid" | "createdAt" | "updatedAt"> & {
  issueDate: string;
  dueDate: string;
  items: LineItem[];
  discountValue: number;
  shipping: number;
  amountPaid: number;
  createdAt: string;
  updatedAt: string;
};

export const NUMBER_TAKEN = { number: "Another invoice already uses this number." };

const day = (d: Date) => d.toISOString().slice(0, 10);
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export function toInvoice(row: InvoiceRow): Invoice {
  return {
    ...row,
    issueDate: day(row.issueDate),
    dueDate: day(row.dueDate),
    items: Array.isArray(row.items) ? (row.items as LineItem[]) : [],
    discountValue: Number(row.discountValue),
    shipping: Number(row.shipping),
    amountPaid: Number(row.amountPaid),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const totalsOf = (i: Pick<Invoice, "items" | "discountType" | "discountValue" | "taxRate" | "shipping" | "amountPaid">) => calculateTotals(i);

/** Validated input → database values. */
export function invoiceData(d: InvoiceData) {
  return {
    ...d,
    issueDate: toDate(d.issueDate),
    dueDate: toDate(d.dueDate),
    items: d.items,
    discountValue: BigInt(d.discountValue),
    shipping: BigInt(d.shipping),
    amountPaid: BigInt(d.amountPaid),
  };
}

/** Every invoice, newest first. null means the table doesn't exist yet. */
export async function listInvoices() {
  const rows = await ifMigratedPrisma(() => prisma().invoice.findMany({ orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }] }));
  return rows?.map(toInvoice) ?? null;
}

export async function getInvoice(id: string) {
  const row = await prisma().invoice.findUnique({ where: { id } });
  return row ? toInvoice(row) : null;
}

/** Every invoice write expires this, so share pages never show stale or switched-off invoices. */
export const INVOICES_TAG = "invoices";

/**
 * What a share link may show: anything but a draft. Cached (and so the page can answer 404 before
 * streaming); `today` is read here too, so the OVERDUE stamp is at most an hour late.
 */
export async function getSharedInvoice(token: string) {
  "use cache";
  cacheTag(INVOICES_TAG);
  cacheLife("hours");
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = await ifMigratedPrisma(() => prisma().invoice.findUnique({ where: { shareToken: token } }));
  if (!row || row.status === ("DRAFT" satisfies InvoiceStatusValue)) return null;
  return { invoice: toInvoice(row), today: day(new Date()) };
}

/** Next free number for the year, e.g. SV-2026-0007. */
export async function nextInvoiceNumber(year = new Date().getUTCFullYear()) {
  const prefix = `SV-${year}-`;
  const rows = await prisma().invoice.findMany({ where: { number: { startsWith: prefix } }, select: { number: true } });
  const max = rows.reduce((m, r) => Math.max(m, Number(r.number.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}
