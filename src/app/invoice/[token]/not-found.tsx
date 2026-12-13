import { invoiceCopy as copy } from "@/content/invoice";
import { LogoImage } from "@/components/shared/logo";

// A wrong, replaced or switched-off link, or a draft: plain, and says nothing about why.
export default function InvoiceNotFound() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <LogoImage className="h-7" />
      <h1 className="display text-4xl tracking-[-0.04em] text-balance">{copy.unavailable}</h1>
      <p className="text-lg leading-relaxed text-muted-foreground">{copy.unavailableHelp}</p>
    </main>
  );
}
