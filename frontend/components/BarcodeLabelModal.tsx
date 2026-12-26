"use client";

import { useState } from "react";
import { Printer, X } from "lucide-react";
import { BarcodeDownloadPanel } from "@/components/BarcodeDownloadPanel";
import { useTranslation } from "@/components/I18nProvider";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useShopSettings } from "@/hooks/useShopSettings";
import { currencySymbolOf } from "@/lib/format";
import { productLabel } from "@/lib/labelImage";
import { printLabelViaQz } from "@/lib/qz";
import type { Product } from "@/lib/types";

export function BarcodeLabelModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const { t } = useTranslation();
  const { show } = useToast();
  const { data: shop } = useShopSettings();
  const [copies, setCopies] = useState("1");
  const [printing, setPrinting] = useState(false);

  async function print() {
    const count = Math.min(100, Math.max(1, Math.floor(Number(copies)) || 1));
    setPrinting(true);
    try {
      await printLabelViaQz(await productLabel(product, currencySymbolOf(shop)), count);
      show(t("barcodeLabel.printed", { count }), "success");
    } catch {
      show(t("barcodeLabel.printFailed"), "error");
    } finally {
      setPrinting(false);
    }
  }
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="barcode-modal-title"
        className="w-full max-w-sm rounded-xl bg-surface p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="barcode-modal-title" className="text-lg font-semibold text-foreground">
            {t("barcodeLabel.title")}
          </h2>
          <button type="button" aria-label={t("common.closeDialog")} onClick={onClose} className="text-foreground/40 hover:text-foreground">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mb-4 text-sm text-foreground/70">{product.name}</p>

        <form
          className="mb-4 flex items-end gap-2 border-b border-border pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            print();
          }}
        >
          <div className="w-24">
            <Field label={t("barcodeLabel.copies")} type="number" min={1} max={100} value={copies} onChange={(e) => setCopies(e.target.value)} />
          </div>
          <Button type="submit" disabled={printing} className="flex-1">
            <Printer className="h-4 w-4" aria-hidden="true" />
            {t("barcodeLabel.print")}
          </Button>
        </form>

        <BarcodeDownloadPanel value={product.barcode} />
      </div>
    </div>
  );
}
