import { z } from "zod";
import { CURRENCIES, HUNDRED_PERCENT, MAX_MONEY, MAX_QUANTITY } from "./invoice-math";

// Invoice validation for the admin API (task.md, Task 2 §2.3). Money arrives in minor units and
// percentages in hundredths (see invoice-math.ts). Totals are never accepted from the browser.

export const INVOICE_STATUSES = ["DRAFT", "SENT", "PAID", "VOID"] as const;
export type InvoiceStatusValue = (typeof INVOICE_STATUSES)[number];
export const INVOICE_STATUS_LABELS: Record<InvoiceStatusValue, string> = { DRAFT: "Draft", SENT: "Sent", PAID: "Paid", VOID: "Void" };
export const MAX_ROWS = 100;

const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
const multiLine = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
const line = (max: number, message: string) => z.string().transform(oneLine).pipe(z.string().max(max, message));
const text = (max: number, message: string) => z.string().transform(multiLine).pipe(z.string().max(max, message));
const money = (message: string) => z.number(message).int(message).min(0, message).max(MAX_MONEY, message);
const percent = (message: string) => z.number(message).int(message).min(0, message).max(HUNDRED_PERCENT, message);
const date = z.iso.date("Enter a valid date.");

const item = z.object({
  description: line(500, "Keep each description under 500 characters."),
  quantity: z
    .number("Enter a valid quantity.")
    .min(0, "Enter a valid quantity.")
    .max(MAX_QUANTITY, "Enter a valid quantity.")
    .refine((n) => Math.abs(n * 1000 - Math.round(n * 1000)) < 1e-6, "Use at most 3 decimals in a quantity."),
  unitPrice: money("Enter a valid price."),
  discountPercent: percent("Enter a line discount from 0 to 100%."),
});

export const invoiceSchema = z
  .object({
    number: z
      .string()
      .trim()
      .pipe(z.string().min(1, "Enter an invoice number.").max(40, "Keep the number under 40 characters.").regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Use letters, numbers, dots, dashes and slashes.")),
    status: z.enum(INVOICE_STATUSES),
    currency: z.enum(CURRENCIES, "Choose a currency."),
    issueDate: date,
    dueDate: date,
    clientName: line(120, "Enter the client's name, up to 120 characters.").pipe(z.string().min(1, "Enter the client's name.")),
    clientCompany: line(120, "Keep the company under 120 characters."),
    clientEmail: z.union([z.literal(""), line(254, "Enter a valid email.").pipe(z.email("Enter a valid email."))]),
    clientAddress: text(500, "Keep the address under 500 characters."),
    // Empty rows (no description, no price) are dropped; a priced row needs a description.
    items: z
      .array(item)
      .max(MAX_ROWS, `Use at most ${MAX_ROWS} rows.`)
      .transform((rows) => rows.filter((r) => r.description !== "" || r.unitPrice !== 0))
      .refine((rows) => rows.every((r) => r.description !== ""), "Add a description to every row with a price."),
    discountType: z.enum(["PERCENT", "FIXED"]),
    discountValue: money("Enter a valid discount."),
    taxLabel: line(40, "Keep the tax name under 40 characters.").transform((s) => s || "Tax"),
    taxRate: percent("Enter a tax rate from 0 to 100%."),
    shipping: money("Enter a valid amount."),
    amountPaid: money("Enter a valid amount."),
    notes: text(2000, "Keep notes under 2,000 characters."),
    paymentDetails: text(2000, "Keep payment details under 2,000 characters."),
  })
  .refine((v) => v.discountType === "FIXED" || v.discountValue <= HUNDRED_PERCENT, { path: ["discountValue"], message: "Enter a discount from 0 to 100%." })
  .refine((v) => v.dueDate >= v.issueDate, { path: ["dueDate"], message: "The due date can't be before the issue date." });

export type InvoiceInput = z.input<typeof invoiceSchema>;
export type InvoiceData = z.output<typeof invoiceSchema>;
