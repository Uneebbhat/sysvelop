import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { invoiceCopy as copy } from "@/content/invoice";
import { getSharedInvoice } from "@/lib/invoices";
import { InvoiceDocument } from "@/components/invoices/invoice-document";
import { PrintButton } from "@/components/invoices/print-button";

// Private invoice link for a client (task.md, Task 2 §2.5): no site menu, never indexed (see also
// next.config.ts headers). Rendered on first visit and cached under INVOICES_TAG, which every
// invoice write expires, so a replaced or switched-off link answers 404 straight away.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  // cacheComponents needs at least one; this token is invalid, so it resolves to the 404.
  return [{ token: "_none" }];
}

export async function generateMetadata({ params }: PageProps<"/invoice/[token]">): Promise<Metadata> {
  const shared = await getSharedInvoice((await params).token);
  return {
    title: shared ? `${copy.title} ${shared.invoice.number}` : copy.unavailable,
    robots: { index: false, follow: false },
  };
}

export default async function SharedInvoicePage({ params }: PageProps<"/invoice/[token]">) {
  const shared = await getSharedInvoice((await params).token);
  if (!shared) notFound();

  return (
    <main className="min-h-svh bg-muted/40 px-4 py-8 sm:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <div className="flex justify-end">
          <PrintButton label={copy.print} />
        </div>
        <InvoiceDocument invoice={shared.invoice} today={shared.today} className="rounded-lg border shadow-sm" />
      </div>
    </main>
  );
}
