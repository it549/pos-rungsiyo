"use client";

import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/Toast";
import { useTranslation } from "@/components/I18nProvider";
import { openReceiptPrint } from "@/lib/print";

// Print goes to QZ Tray when this till has it switched on, and otherwise to the
// browser's print dialog.
export function ReceiptActions({ invoiceId, className }: { invoiceId: number; className?: string }) {
  const { show } = useToast();
  const { t } = useTranslation();
  return (
    <div className={`flex flex-wrap gap-2 ${className || ""}`}>
      <Button type="button" variant="secondary" onClick={() => openReceiptPrint(invoiceId, () => show(t("qz.fallback"), "error"))}>
        <Printer className="h-4 w-4" aria-hidden="true" />
        {t("receipt.print")}
      </Button>
      <a href={`/api/print/${invoiceId}/pdf`} download className="contents">
        <Button type="button" variant="secondary">
          <Download className="h-4 w-4" aria-hidden="true" />
          {t("receipt.downloadPdf")}
        </Button>
      </a>
    </div>
  );
}
