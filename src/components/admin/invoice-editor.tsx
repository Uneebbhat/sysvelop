"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CopyIcon, FilesIcon, LinkIcon, PlusIcon, RefreshCwIcon, Trash2Icon, UnlinkIcon, XIcon } from "lucide-react";
import { DEFAULT_ROWS, invoiceCopy as copy } from "@/content/invoice";
import { callApi, type ApiResult } from "@/lib/api-client";
import {
  CURRENCIES,
  calculateTotals,
  formatMoney,
  moneyInput,
  parseMoney,
  parsePercent,
  parseQuantity,
  percentInput,
  type DiscountType,
} from "@/lib/invoice-math";
import { INVOICE_STATUSES, INVOICE_STATUS_LABELS, MAX_ROWS, type InvoiceStatusValue } from "@/lib/invoice-schema";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { InvoiceDocument, type InvoiceView } from "@/components/invoices/invoice-document";
import { PrintButton } from "@/components/invoices/print-button";
import { Field, Panel, controlClass } from "./content-form";

// Invoice editor (task.md, Task 2 §2.4). Inputs keep the text as typed; invoice-math parses it on
// every change for the live amounts, totals and preview, and the API receives exact minor units.

/** A saved invoice, as the page passes it in (money in minor units, dates YYYY-MM-DD). */
export type EditorInvoice = Omit<InvoiceView, "status"> & { id: string; version: number; status: InvoiceStatusValue; shareToken: string | null };

type Row = { description: string; quantity: string; unitPrice: string; discountPercent: string };
type State = {
  number: string;
  status: InvoiceStatusValue;
  currency: string;
  issueDate: string;
  dueDate: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  rows: Row[];
  discountType: DiscountType;
  discountValue: string;
  taxLabel: string;
  taxRate: string;
  shipping: string;
  amountPaid: string;
  notes: string;
  paymentDetails: string;
};
type Errors = Record<string, string>;

const API = "/api/admin/invoices";
const blankRow: Row = { description: "", quantity: "1", unitPrice: "", discountPercent: "" };
const input = "h-11 bg-card md:h-9";
const numeric = cn(input, "text-right tabular-nums");
const noop = () => () => {};

function toState(i: EditorInvoice): State {
  const m = (n: number) => (n ? moneyInput(n, i.currency) : "");
  const p = (n: number) => (n ? percentInput(n) : "");
  const rows = i.items.map((r) => ({ description: r.description, quantity: String(r.quantity), unitPrice: m(r.unitPrice), discountPercent: p(r.discountPercent) }));
  return {
    number: i.number,
    status: i.status,
    currency: i.currency,
    issueDate: i.issueDate,
    dueDate: i.dueDate,
    clientName: i.clientName,
    clientCompany: i.clientCompany,
    clientEmail: i.clientEmail,
    clientAddress: i.clientAddress,
    rows: rows.length ? rows : Array.from({ length: DEFAULT_ROWS }, () => blankRow),
    discountType: i.discountType,
    discountValue: i.discountType === "PERCENT" ? p(i.discountValue) : m(i.discountValue),
    taxLabel: i.taxLabel,
    taxRate: p(i.taxRate),
    shipping: m(i.shipping),
    amountPaid: m(i.amountPaid),
    notes: i.notes,
    paymentDetails: i.paymentDetails,
  };
}

/** Text → numbers. Unparseable fields become errors (and count as 0 in the preview). */
function parse(s: State) {
  const errors: Errors = {};
  const money = (key: string, text: string) => {
    const v = parseMoney(text, s.currency);
    if (v === null) errors[key] = "Enter an amount like 1250.50.";
    return v ?? 0;
  };
  const percent = (key: string, text: string) => {
    const v = parsePercent(text);
    if (v === null) errors[key] = "Enter a percentage from 0 to 100.";
    return v ?? 0;
  };
  const items = s.rows.map((r, i) => {
    const quantity = parseQuantity(r.quantity);
    if (quantity === null) errors[`items.${i}.quantity`] = "Enter a quantity, up to 3 decimals.";
    const item = {
      description: r.description.trim(),
      quantity: quantity ?? 0,
      unitPrice: money(`items.${i}.unitPrice`, r.unitPrice),
      discountPercent: percent(`items.${i}.discountPercent`, r.discountPercent),
    };
    if (!item.description && item.unitPrice) errors[`items.${i}.description`] = "Add a description for this row.";
    return item;
  });
  const view: InvoiceView = {
    number: s.number.trim(),
    status: s.status,
    currency: s.currency,
    issueDate: s.issueDate,
    dueDate: s.dueDate,
    clientName: s.clientName.trim(),
    clientCompany: s.clientCompany.trim(),
    clientEmail: s.clientEmail.trim(),
    clientAddress: s.clientAddress.trim(),
    items,
    discountType: s.discountType,
    discountValue: s.discountType === "PERCENT" ? percent("discountValue", s.discountValue) : money("discountValue", s.discountValue),
    taxLabel: s.taxLabel.trim() || "Tax",
    taxRate: percent("taxRate", s.taxRate),
    shipping: money("shipping", s.shipping),
    amountPaid: money("amountPaid", s.amountPaid),
    notes: s.notes.trim(),
    paymentDetails: s.paymentDetails.trim(),
  };
  if (!view.number) errors.number = "Enter an invoice number.";
  if (!view.clientName) errors.clientName = "Enter the client's name.";
  if (!view.issueDate) errors.issueDate = "Enter the issue date.";
  if (!view.dueDate) errors.dueDate = "Enter the due date.";
  else if (view.dueDate < view.issueDate) errors.dueDate = "The due date can't be before the issue date.";
  return { view, errors };
}

export function InvoiceEditor({ item, initial }: { item?: EditorInvoice; initial: EditorInvoice }) {
  const router = useRouter();
  const [state, setState] = React.useState<State>(() => toState(item ?? initial));
  const [errors, setErrors] = React.useState<Errors>({});
  const [message, setMessage] = React.useState("");
  const [dirty, setDirty] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  // The site's own address, for the full share link; empty while rendering on the server.
  const origin = React.useSyncExternalStore(noop, () => window.location.origin, () => "");

  const { view } = parse(state);
  const totals = calculateTotals(view);
  const money = (n: number) => formatMoney(n, state.currency);
  const id = item?.id;
  const shareUrl = item?.shareToken ? `${origin}/invoice/${item.shareToken}` : "";

  // Flag unsaved changes before leaving the page.
  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // After errors render, take the reader to the first one.
  React.useEffect(() => {
    if (Object.keys(errors).length) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-error]")?.focus();
  }, [errors]);

  // Pages are hidden, not unmounted, on navigation: don't come back to an open dialog.
  React.useLayoutEffect(() => () => setConfirmDelete(false), []);

  function set<K extends keyof State>(key: K, value: State[K]) {
    setState((s) => ({ ...s, [key]: value }));
    setDirty(true);
    setMessage("");
  }
  function setRow(i: number, patch: Partial<Row>) {
    setState((s) => ({ ...s, rows: s.rows.map((r, n) => (n === i ? { ...r, ...patch } : r)) }));
    setDirty(true);
    setMessage("");
  }

  function save() {
    if (pending) return;
    const { view: v, errors: found } = parse(state);
    if (Object.keys(found).length) {
      setMessage("Fix the highlighted fields.");
      return setErrors(found);
    }
    setErrors({});
    startTransition(async () => {
      const result = item ? await callApi(`${API}/${item.id}`, "PATCH", { action: "save", version: item.version, invoice: v }) : await callApi<{ id: string }>(API, "POST", v);
      if (!result.ok) {
        setMessage(result.message);
        if (result.errors) setErrors(result.errors);
        return;
      }
      setDirty(false);
      toast.success("Invoice saved");
      if (!item) router.push(`/admin/invoices/${(result.data as { id: string }).id}`);
      else router.refresh();
    });
  }

  /** Link, duplicate and delete act on the saved invoice, so unsaved edits must be saved first. */
  function run<T>(action: () => Promise<ApiResult<T>>, done: (data: T) => void, { ignoreEdits = false } = {}) {
    if (pending) return;
    if (dirty && !ignoreEdits) return void toast.error("Save your changes first.");
    startTransition(async () => {
      const result = await action();
      if (!result.ok) return void toast.error(result.message);
      done(result.data);
    });
  }

  async function copyLink(token: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/invoice/${token}`);
      toast.success(state.status === "DRAFT" ? "Link copied. It opens once the invoice is marked Sent." : "Link copied");
    } catch {
      toast.message("Copy the link from the box below.");
    }
    router.refresh();
  }
  const newLink = () => run(() => callApi<{ shareToken: string }>(`${API}/${id}/share`, "POST"), (d) => copyLink(d.shareToken));

  const amountField = (key: string, label: string, value: string, onChange: (v: string) => void) => (
    <Field label={label} error={errors[key]}>
      {(p) => <Input {...p} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={numeric} />}
    </Field>
  );
  const button = "h-11 px-4 md:h-9";

  return (
    <div className="flex flex-col gap-8">
      <form ref={formRef} noValidate onSubmit={(e) => (e.preventDefault(), save())} className="flex max-w-4xl flex-col gap-6">
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-6">
          <Panel title="Invoice">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label={copy.number} error={errors.number}>
                {(p) => <Input {...p} value={state.number} maxLength={40} onChange={(e) => set("number", e.target.value)} className={input} />}
              </Field>
              <Field label="Status" hint="Drafts can't be opened by link." error={errors.status}>
                {(p) => (
                  <select {...p} value={state.status} onChange={(e) => set("status", e.target.value as InvoiceStatusValue)} className={`${controlClass} h-11 md:h-9`}>
                    {INVOICE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {INVOICE_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Currency" error={errors.currency}>
                {(p) => (
                  <select {...p} value={state.currency} onChange={(e) => set("currency", e.target.value)} className={`${controlClass} h-11 md:h-9`}>
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label={copy.issueDate} error={errors.issueDate}>
                {(p) => <input {...p} type="date" value={state.issueDate} onChange={(e) => set("issueDate", e.target.value)} className={`${controlClass} h-11 md:h-9`} />}
              </Field>
              <Field label={copy.dueDate} error={errors.dueDate}>
                {(p) => <input {...p} type="date" value={state.dueDate} onChange={(e) => set("dueDate", e.target.value)} className={`${controlClass} h-11 md:h-9`} />}
              </Field>
            </div>
          </Panel>

          <Panel title={copy.billTo}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Client name" error={errors.clientName}>
                {(p) => <Input {...p} value={state.clientName} maxLength={120} onChange={(e) => set("clientName", e.target.value)} className={input} />}
              </Field>
              <Field label="Company (optional)" error={errors.clientCompany}>
                {(p) => <Input {...p} value={state.clientCompany} maxLength={120} onChange={(e) => set("clientCompany", e.target.value)} className={input} />}
              </Field>
              <Field label="Email (optional)" error={errors.clientEmail}>
                {(p) => <Input {...p} type="email" value={state.clientEmail} maxLength={254} onChange={(e) => set("clientEmail", e.target.value)} className={input} />}
              </Field>
              <Field label="Address (optional)" error={errors.clientAddress}>
                {(p) => <textarea {...p} rows={2} value={state.clientAddress} maxLength={500} onChange={(e) => set("clientAddress", e.target.value)} className={cn(controlClass, "resize-y py-2")} />}
              </Field>
            </div>
          </Panel>

          <Panel title="Items" hint="Empty rows are left off the invoice." error={errors.items}>
            <ol className="flex flex-col gap-4">
              {state.rows.map((row, i) => {
                const n = i + 1;
                const field = (k: keyof Row, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => {
                  const fieldId = `row-${i}-${k}`;
                  const error = errors[`items.${i}.${k}`];
                  return (
                    <div className="flex min-w-0 flex-col gap-1">
                      <label htmlFor={fieldId} className="text-xs text-muted-foreground">
                        {label}
                        <span className="sr-only">, row {n}</span>
                      </label>
                      <Input
                        id={fieldId}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${fieldId}-error` : undefined}
                        value={row[k]}
                        onChange={(e) => setRow(i, { [k]: e.target.value })}
                        className={input}
                        {...extra}
                      />
                      {error ? (
                        <p id={`${fieldId}-error`} className="text-xs text-destructive">
                          {error}
                        </p>
                      ) : null}
                    </div>
                  );
                };
                return (
                  <li key={i} className="flex gap-2 border-b pb-4">
                    <span aria-hidden="true" className="mt-7 w-5 shrink-0 text-sm text-muted-foreground tabular-nums">
                      {n}
                    </span>
                    <div className="grid min-w-0 flex-1 grid-cols-2 gap-3 md:grid-cols-[1fr_5rem_8rem_6rem_8rem]">
                      <div className="col-span-2 md:col-span-1">{field("description", copy.description, { maxLength: 500 })}</div>
                      {field("quantity", copy.quantity, { inputMode: "decimal", className: numeric })}
                      {field("unitPrice", copy.unitPrice, { inputMode: "decimal", className: numeric })}
                      {field("discountPercent", copy.lineDiscount, { inputMode: "decimal", className: numeric })}
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-muted-foreground">{copy.amount}</span>
                        <output aria-label={`Row ${n} amount`} className="flex h-11 items-center justify-end text-sm tabular-nums md:h-9">
                          {money(totals.lines[i])}
                        </output>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="mt-5 size-11 shrink-0 text-muted-foreground md:size-9"
                      aria-label={`Remove row ${n}`}
                      onClick={() => set("rows", state.rows.filter((_, k) => k !== i))}
                    >
                      <XIcon />
                    </Button>
                  </li>
                );
              })}
            </ol>
            {state.rows.length < MAX_ROWS ? (
              <Button variant="outline" className="h-11 self-start md:h-9" onClick={() => set("rows", [...state.rows, blankRow])}>
                <PlusIcon />
                Add row
              </Button>
            ) : null}
          </Panel>

          <Panel title="Totals">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Invoice discount type">
                {(p) => (
                  <select
                    {...p}
                    value={state.discountType}
                    onChange={(e) => {
                      set("discountType", e.target.value as DiscountType);
                      set("discountValue", "");
                    }}
                    className={`${controlClass} h-11 md:h-9`}
                  >
                    <option value="PERCENT">Percentage</option>
                    <option value="FIXED">Fixed amount</option>
                  </select>
                )}
              </Field>
              {amountField("discountValue", state.discountType === "PERCENT" ? "Invoice discount %" : `Invoice discount (${state.currency})`, state.discountValue, (v) => set("discountValue", v))}
              <Field label="Tax name" hint="For example VAT, GST or Sales tax." error={errors.taxLabel}>
                {(p) => <Input {...p} value={state.taxLabel} maxLength={40} onChange={(e) => set("taxLabel", e.target.value)} className={input} />}
              </Field>
              {amountField("taxRate", "Tax rate %", state.taxRate, (v) => set("taxRate", v))}
              {amountField("shipping", `${copy.shipping} (${state.currency})`, state.shipping, (v) => set("shipping", v))}
              {amountField("amountPaid", `${copy.amountPaid} (${state.currency})`, state.amountPaid, (v) => set("amountPaid", v))}
            </div>
            <dl aria-live="polite" className="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm tabular-nums">
              <dt className="text-muted-foreground">{copy.subtotal}</dt>
              <dd className="text-right">{money(totals.subtotal)}</dd>
              <dt className="text-muted-foreground">{copy.discount}</dt>
              <dd className="text-right">−{money(totals.discount)}</dd>
              <dt className="text-muted-foreground">{view.taxLabel}</dt>
              <dd className="text-right">{money(totals.tax)}</dd>
              <dt className="text-muted-foreground">{copy.shipping}</dt>
              <dd className="text-right">{money(totals.shipping)}</dd>
              <dt className="border-t pt-1 font-semibold">{copy.total}</dt>
              <dd data-testid="invoice-total" className="border-t pt-1 text-right font-semibold">
                {money(totals.total)}
              </dd>
              <dt className="text-muted-foreground">{copy.balance}</dt>
              <dd className="text-right">{money(totals.balance)}</dd>
            </dl>
          </Panel>

          <Panel title="Footer">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`${copy.paymentDetails} (optional)`} hint="Bank details or a payment link." error={errors.paymentDetails}>
                {(p) => <textarea {...p} rows={4} value={state.paymentDetails} maxLength={2000} onChange={(e) => set("paymentDetails", e.target.value)} className={cn(controlClass, "resize-y py-2")} />}
              </Field>
              <Field label={`${copy.notes} (optional)`} hint="Terms, thanks, or anything else." error={errors.notes}>
                {(p) => <textarea {...p} rows={4} value={state.notes} maxLength={2000} onChange={(e) => set("notes", e.target.value)} className={cn(controlClass, "resize-y py-2")} />}
              </Field>
            </div>
          </Panel>
        </fieldset>

        <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t bg-background py-4">
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {message}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className={button} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <PrintButton label="Print" variant="outline" />
            {id ? (
              <>
                {item?.shareToken ? (
                  <>
                    <Button variant="outline" className={button} disabled={pending} onClick={() => copyLink(item.shareToken!)}>
                      <CopyIcon />
                      Copy share link
                    </Button>
                    <Button variant="ghost" className={button} disabled={pending} onClick={newLink}>
                      <RefreshCwIcon />
                      Replace link
                    </Button>
                    <Button
                      variant="ghost"
                      className={button}
                      disabled={pending}
                      onClick={() =>
                        run(
                          () => callApi(`${API}/${id}/share`, "DELETE"),
                          () => {
                            toast.success("Link turned off");
                            router.refresh();
                          },
                        )
                      }
                    >
                      <UnlinkIcon />
                      Turn link off
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" className={button} disabled={pending} onClick={newLink}>
                    <LinkIcon />
                    Create share link
                  </Button>
                )}
                <Button
                  variant="ghost"
                  className={button}
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => callApi<{ id: string }>(`${API}/${id}/duplicate`, "POST"),
                      (d) => {
                        toast.success("Copied as a new draft");
                        router.push(`/admin/invoices/${d.id}`);
                      },
                    )
                  }
                >
                  <FilesIcon />
                  Duplicate
                </Button>
                <Button variant="ghost" className={`${button} text-muted-foreground hover:text-destructive`} disabled={pending} onClick={() => setConfirmDelete(true)}>
                  <Trash2Icon />
                  Delete
                </Button>
              </>
            ) : null}
          </div>
          {shareUrl ? (
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Share link{item?.status === "DRAFT" ? " (opens once the invoice is saved as Sent)" : ""}
              <input readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} className={`${controlClass} h-9 font-mono text-xs`} />
            </label>
          ) : null}
        </div>
      </form>

      <section aria-labelledby="preview-heading" className="flex max-w-4xl flex-col gap-3">
        <h2 id="preview-heading" className="text-base font-medium">
          Preview
        </h2>
        <InvoiceDocument invoice={view} className="rounded-lg border shadow-sm" />
      </section>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this invoice?</AlertDialogTitle>
            <AlertDialogDescription>{`Invoice ${view.number} will be permanently removed, and its share link will stop working.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmDelete(false);
                run(
                  () => callApi(`${API}/${id}`, "DELETE"),
                  () => {
                    setDirty(false);
                    toast.success("Invoice deleted");
                    router.push("/admin/invoices");
                  },
                  { ignoreEdits: true },
                );
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
