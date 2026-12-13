import { connection } from "next/server";
import { notFound } from "next/navigation";
import { DEFAULT_DUE_DAYS } from "@/content/invoice";
import { requireAdmin } from "@/lib/auth";
import { ID_PATTERN } from "@/lib/id";
import { getInvoice, listInvoices, nextInvoiceNumber } from "@/lib/invoices";
import { ContentPage, SetupNotice } from "@/components/admin/content-page";
import { InvoiceEditor, type EditorInvoice } from "@/components/admin/invoice-editor";

// `/admin/invoices/new` creates; any other id edits.
export default function InvoiceAdminPage({ params }: PageProps<"/admin/invoices/[id]">) {
  return (
    <ContentPage title="Invoice">
      <Editor params={params} />
    </ContentPage>
  );
}

async function Editor({ params }: Pick<PageProps<"/admin/invoices/[id]">, "params">) {
  await requireAdmin();
  await connection(); // today's date and the next number are per request
  const { id } = await params;
  // Also tells us whether the table exists yet.
  if (!(await listInvoices())) return <SetupNotice />;

  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(new Date(`${today}T00:00:00Z`).getTime() + DEFAULT_DUE_DAYS * 86_400_000).toISOString().slice(0, 10);
  const blank: EditorInvoice = {
    id: "",
    version: 0,
    shareToken: null,
    number: await nextInvoiceNumber(),
    status: "DRAFT",
    currency: "USD",
    issueDate: today,
    dueDate: due,
    clientName: "",
    clientCompany: "",
    clientEmail: "",
    clientAddress: "",
    items: [],
    discountType: "PERCENT",
    discountValue: 0,
    taxLabel: "Tax",
    taxRate: 0,
    shipping: 0,
    amountPaid: 0,
    notes: "",
    paymentDetails: "",
  };
  if (id === "new") return <InvoiceEditor key="new" initial={blank} />;

  const invoice = ID_PATTERN.test(id) ? await getInvoice(id) : null;
  if (!invoice) notFound();
  return <InvoiceEditor key={`${id}:${invoice.version}:${invoice.shareToken ?? ""}`} item={invoice} initial={blank} />;
}
