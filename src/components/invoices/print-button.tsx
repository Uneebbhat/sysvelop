"use client";

import { PrinterIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";

/** Opens the browser's print dialog, which also offers "Save as PDF". */
export function PrintButton({ label, variant = "default" }: { label: string; variant?: "default" | "outline" }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonVariants({ variant, className: "h-11 px-4 md:h-9" })}>
      <PrinterIcon aria-hidden="true" />
      {label}
    </button>
  );
}
