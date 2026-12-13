import { site } from "./site";

// Invoices (task.md, Task 2). Company details come from site.ts, so they're typed once.
// TODO(owner): the labels below are functional invoice wording proposed for Task 2, awaiting approval.

export const invoiceCompany = {
  name: site.name,
  email: site.contactEmail,
  phone: site.phone.display,
  // Owner decision, 12 December 2026: no address for now. Add one here and it appears on every invoice.
  address: "",
};

/** New invoices fall due this many days after they're issued. */
export const DEFAULT_DUE_DAYS = 14;
/** Rows a new invoice starts with. */
export const DEFAULT_ROWS = 5;

export const invoiceCopy = {
  title: "Invoice",
  number: "Invoice number",
  issueDate: "Issue date",
  dueDate: "Due date",
  billTo: "Bill to",
  description: "Description",
  quantity: "Qty",
  unitPrice: "Unit price",
  lineDiscount: "Discount %",
  amount: "Amount",
  subtotal: "Subtotal",
  discount: "Discount",
  shipping: "Shipping and other fees",
  total: "Total",
  amountPaid: "Amount paid",
  balance: "Balance due",
  paymentDetails: "Payment details",
  notes: "Notes",
  print: "Print or save as PDF",
  stamps: { PAID: "Paid", OVERDUE: "Overdue", VOID: "Void" },
  unavailable: "This invoice isn't available",
  unavailableHelp: "The link may have been replaced or turned off. Ask the sender for a new one.",
};
