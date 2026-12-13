import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formatMoney, isOverdue } from "@/lib/invoice-math";
import { INVOICE_STATUSES, INVOICE_STATUS_LABELS, type InvoiceStatusValue } from "@/lib/invoice-schema";
import { listInvoices, totalsOf } from "@/lib/invoices";
import { cn } from "@/lib/utils";
import { ContentPage, SetupNotice } from "@/components/admin/content-page";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export default function InvoicesPage({ searchParams }: PageProps<"/admin/invoices">) {
  return (
    <ContentPage title="Invoices">
      <Invoices searchParams={searchParams} />
    </ContentPage>
  );
}

async function Invoices({ searchParams }: Pick<PageProps<"/admin/invoices">, "searchParams">) {
  await requireAdmin();
  const rows = await listInvoices();
  if (!rows) return <SetupNotice />;

  const params = await searchParams;
  const status = INVOICE_STATUSES.includes(params.status as InvoiceStatusValue) ? (params.status as InvoiceStatusValue) : null;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const needle = q.toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!status || r.status === status) &&
      (!needle || [r.number, r.clientName, r.clientCompany, r.clientEmail].some((v) => v.toLowerCase().includes(needle))),
  );
  const href = (s: InvoiceStatusValue | null) => `?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(q ? { q } : {}) })}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <form role="search" className="flex flex-col gap-1">
          <label htmlFor="invoice-search" className="text-sm font-medium">
            Search
          </label>
          <div className="flex gap-2">
            {status ? <input type="hidden" name="status" value={status} /> : null}
            <input
              id="invoice-search"
              name="q"
              defaultValue={q}
              placeholder="Number, client or email"
              className="h-11 w-full rounded-md border border-input bg-card px-2.5 text-base md:h-9 md:w-64 md:text-sm"
            />
            <button type="submit" className={buttonVariants({ variant: "outline", className: "h-11 px-4 md:h-9" })}>
              Search
            </button>
          </div>
        </form>
        <Link href="/admin/invoices/new" className={buttonVariants({ className: "h-11 self-start px-4 md:h-9" })}>
          <PlusIcon />
          New invoice
        </Link>
      </div>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {[null, ...INVOICE_STATUSES].map((s) => {
          const active = s === status;
          return (
            <Link
              key={s ?? "all"}
              href={href(s)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-11 items-center gap-1.5 rounded-md border px-3 text-sm md:h-9",
                active ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-muted",
              )}
            >
              {s ? INVOICE_STATUS_LABELS[s] : "All"}
              <span className={active ? "opacity-80" : "text-muted-foreground"}>{s ? rows.filter((r) => r.status === s).length : rows.length}</span>
            </Link>
          );
        })}
      </nav>

      {shown.length ? (
        <div className="overflow-hidden rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead className="hidden md:table-cell">Issued</TableHead>
                <TableHead className="hidden sm:table-cell">Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => {
                const t = totalsOf(r);
                const overdue = isOverdue(r.status, r.dueDate, t.balance);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="max-w-56 whitespace-normal">
                      <Link href={`/admin/invoices/${r.id}`} className="font-medium break-words hover:underline">
                        {r.number}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">{r.clientCompany || r.clientName}</p>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{shortDate(r.issueDate)}</TableCell>
                    <TableCell className={cn("hidden sm:table-cell", overdue ? "text-destructive" : "text-muted-foreground")}>{shortDate(r.dueDate)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(t.total, r.currency)}</TableCell>
                    <TableCell>
                      <Badge variant={r.status === "PAID" ? "secondary" : r.status === "DRAFT" || r.status === "VOID" ? "outline" : "default"}>
                        {overdue ? "Overdue" : INVOICE_STATUS_LABELS[r.status]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {rows.length ? "No invoices match." : "No invoices yet. Use “New invoice” to create one."}
        </p>
      )}
    </div>
  );
}
