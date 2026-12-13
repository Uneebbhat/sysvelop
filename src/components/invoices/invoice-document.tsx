import { invoiceCompany as company, invoiceCopy as copy } from "@/content/invoice";
import { calculateTotals, formatMoney, isOverdue, percentInput, type LineItem } from "@/lib/invoice-math";
import { cn } from "@/lib/utils";
import { LogoImage } from "@/components/shared/logo";

// The invoice as the client sees it (task.md, Task 2 §2.5). No hooks, so the same markup is the
// share page (server) and the editor's live preview (client). Print styles: globals.css, @media print.

export type InvoiceView = {
  number: string;
  status: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  items: LineItem[];
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  taxLabel: string;
  taxRate: number;
  shipping: number;
  amountPaid: number;
  notes: string;
  paymentDetails: string;
};

const longDate = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`))
    : "";

/** `today` (YYYY-MM-DD) decides the OVERDUE stamp; defaults to now. */
export function InvoiceDocument({ invoice, today, className }: { invoice: InvoiceView; today?: string; className?: string }) {
  const t = calculateTotals(invoice);
  const money = (n: number) => formatMoney(n, invoice.currency);
  const rows = invoice.items.map((item, i) => ({ item, amount: t.lines[i] })).filter(({ item }) => item.description || item.unitPrice);
  const anyLineDiscount = rows.some(({ item }) => item.discountPercent > 0);
  const stamp =
    invoice.status === "VOID"
      ? copy.stamps.VOID
      : invoice.status === "PAID"
        ? copy.stamps.PAID
        : isOverdue(invoice.status, invoice.dueDate, t.balance, today)
          ? copy.stamps.OVERDUE
          : null;

  return (
    <article className={cn("invoice-document relative bg-white p-6 text-[#1b1b1b] sm:p-10", className)} aria-label={`${copy.title} ${invoice.number}`}>
      {stamp ? (
        <p
          className={cn(
            "invoice-stamp absolute top-3 right-3 rotate-[-8deg] rounded-md border-2 px-3 py-1 text-sm font-semibold tracking-[0.2em] uppercase sm:top-4 sm:right-4",
            stamp === copy.stamps.PAID ? "border-emerald-700 text-emerald-800" : "border-red-700 text-red-800",
          )}
        >
          {stamp}
        </p>
      ) : null}

      <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-3">
          <LogoImage className="h-7 w-auto self-start" />
          <address className="text-sm leading-relaxed text-[#555] not-italic">
            <span className="font-medium text-[#1b1b1b]">{company.name}</span>
            {company.address ? <span className="block whitespace-pre-line">{company.address}</span> : null}
            <span className="block">{company.email}</span>
            <span className="block">{company.phone}</span>
          </address>
        </div>
        <div className="sm:pr-28 sm:text-right">
          <h1 className="display text-4xl tracking-[-0.04em]">{copy.title}</h1>
          <dl className="mt-3 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-sm sm:justify-end">
            <dt className="text-[#555]">{copy.number}</dt>
            <dd className="font-medium break-all">{invoice.number}</dd>
            <dt className="text-[#555]">{copy.issueDate}</dt>
            <dd>{longDate(invoice.issueDate)}</dd>
            <dt className="text-[#555]">{copy.dueDate}</dt>
            <dd>{longDate(invoice.dueDate)}</dd>
          </dl>
        </div>
      </header>

      <section className="mt-10">
        <h2 className="text-xs font-semibold tracking-[0.14em] text-[#555] uppercase">{copy.billTo}</h2>
        <p className="mt-2 font-medium break-words">{invoice.clientName}</p>
        <div className="text-sm leading-relaxed break-words text-[#555]">
          {invoice.clientCompany ? <p>{invoice.clientCompany}</p> : null}
          {invoice.clientEmail ? <p>{invoice.clientEmail}</p> : null}
          {invoice.clientAddress ? <p className="whitespace-pre-line">{invoice.clientAddress}</p> : null}
        </div>
      </section>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-[#1b1b1b] text-left">
              <th scope="col" className="w-8 py-2 pr-2 font-medium">#</th>
              <th scope="col" className="py-2 pr-2 font-medium">{copy.description}</th>
              <th scope="col" className="py-2 pr-2 text-right font-medium">{copy.quantity}</th>
              <th scope="col" className="hidden py-2 pr-2 text-right font-medium sm:table-cell print:table-cell">{copy.unitPrice}</th>
              {anyLineDiscount ? <th scope="col" className="hidden py-2 pr-2 text-right font-medium sm:table-cell print:table-cell">{copy.lineDiscount}</th> : null}
              <th scope="col" className="py-2 text-right font-medium">{copy.amount}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ item, amount }, i) => (
              <tr key={i} className="border-b border-[#ddd] align-top">
                <td className="py-2.5 pr-2 text-[#555] tabular-nums">{i + 1}</td>
                <td className="py-2.5 pr-2 whitespace-pre-line break-words">
                  {item.description}
                  {/* Phones drop the price columns, so the detail moves under the description. */}
                  <span className="block text-xs text-[#555] sm:hidden print:hidden">
                    {item.quantity} × {money(item.unitPrice)}
                    {item.discountPercent ? ` · ${percentInput(item.discountPercent)}% off` : ""}
                  </span>
                </td>
                <td className="py-2.5 pr-2 text-right tabular-nums">{item.quantity}</td>
                <td className="hidden py-2.5 pr-2 text-right tabular-nums sm:table-cell print:table-cell">{money(item.unitPrice)}</td>
                {anyLineDiscount ? <td className="hidden py-2.5 pr-2 text-right tabular-nums sm:table-cell print:table-cell">{item.discountPercent ? `${percentInput(item.discountPercent)}%` : ""}</td> : null}
                <td className="py-2.5 text-right tabular-nums">{money(amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="invoice-totals mt-6 ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm tabular-nums">
        <dt className="text-[#555]">{copy.subtotal}</dt>
        <dd className="text-right">{money(t.subtotal)}</dd>
        {t.discount ? (
          <>
            <dt className="text-[#555]">
              {copy.discount}
              {invoice.discountType === "PERCENT" ? ` (${percentInput(invoice.discountValue)}%)` : ""}
            </dt>
            <dd className="text-right">−{money(t.discount)}</dd>
          </>
        ) : null}
        {invoice.taxRate ? (
          <>
            <dt className="text-[#555]">{`${invoice.taxLabel} (${percentInput(invoice.taxRate)}%)`}</dt>
            <dd className="text-right">{money(t.tax)}</dd>
          </>
        ) : null}
        {t.shipping ? (
          <>
            <dt className="text-[#555]">{copy.shipping}</dt>
            <dd className="text-right">{money(t.shipping)}</dd>
          </>
        ) : null}
        <dt className="mt-1 border-t-2 border-[#1b1b1b] pt-2 font-semibold">{copy.total}</dt>
        <dd className="mt-1 border-t-2 border-[#1b1b1b] pt-2 text-right font-semibold">{money(t.total)}</dd>
        {t.amountPaid ? (
          <>
            <dt className="text-[#555]">{copy.amountPaid}</dt>
            <dd className="text-right">−{money(t.amountPaid)}</dd>
            <dt className="font-semibold">{copy.balance}</dt>
            <dd className="text-right font-semibold">{money(t.balance)}</dd>
          </>
        ) : null}
      </dl>

      {invoice.paymentDetails || invoice.notes ? (
        <footer className="mt-10 grid gap-6 border-t border-[#ddd] pt-6 text-sm sm:grid-cols-2">
          {invoice.paymentDetails ? (
            <section>
              <h2 className="text-xs font-semibold tracking-[0.14em] text-[#555] uppercase">{copy.paymentDetails}</h2>
              <p className="mt-2 leading-relaxed whitespace-pre-line break-words">{invoice.paymentDetails}</p>
            </section>
          ) : null}
          {invoice.notes ? (
            <section>
              <h2 className="text-xs font-semibold tracking-[0.14em] text-[#555] uppercase">{copy.notes}</h2>
              <p className="mt-2 leading-relaxed whitespace-pre-line break-words">{invoice.notes}</p>
            </section>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}
