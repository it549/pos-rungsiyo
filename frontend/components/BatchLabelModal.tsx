"use client";

import { useState } from "react";
import { FileText, Printer, Trash2, X } from "lucide-react";
import { useTranslation } from "@/components/I18nProvider";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/Button";
import { useShopSettings } from "@/hooks/useShopSettings";
import { api } from "@/lib/api";
import { currencySymbolOf, formatMoney } from "@/lib/format";
import { productLabel } from "@/lib/labelImage";
import { printLabelSheet } from "@/lib/labelSheet";
import { printLabelViaQz } from "@/lib/qz";
import { effectivePrice } from "@/lib/quote";
import type { Product } from "@/lib/types";

const countOf = (value: string | undefined) => Math.min(100, Math.max(1, Math.floor(Number(value ?? "1")) || 1));

export function BatchLabelModal({ products, onRemove, onClose }: { products: Product[]; onRemove: (id: number) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { show } = useToast();
  const { data: shop } = useShopSettings();
  const [copies, setCopies] = useState<Record<number, string>>({});
  const [printing, setPrinting] = useState(false);
  const total = products.reduce((sum, p) => sum + countOf(copies[p.id]), 0);

  // Read it again: the price may have changed since it was ticked.
  async function latest(selected: Product) {
    const { product } = await api.get<{ product: Product }>(`/products/scan/${encodeURIComponent(selected.barcode)}`);
    if (product.id !== selected.id) throw new Error("barcode moved");
    return product;
  }

  async function sheet() {
    setPrinting(true);
    try {
      const labels = [];
      for (const selected of products) {
        const product = await latest(selected);
        const price = effectivePrice(product);
        const label = { name: product.name, barcode: product.barcode, price: price > 0 ? formatMoney(price, currencySymbolOf(shop)) : undefined };
        for (let i = 0; i < countOf(copies[selected.id]); i++) labels.push(label);
      }
      printLabelSheet(labels);
    } catch {
      show(t("barcodeLabel.sheetFailed"), "error");
    } finally {
      setPrinting(false);
    }
  }

  async function print() {
    setPrinting(true);
    let printed = 0;
    try {
      for (const selected of products) {
        const product = await latest(selected);
        const count = countOf(copies[selected.id]);
        await printLabelViaQz(await productLabel(product, currencySymbolOf(shop)), count);
        printed += count;
        // What is left in the list is what still needs printing.
        onRemove(selected.id);
      }
      show(t("barcodeLabel.printed", { count: printed }), "success");
      onClose();
    } catch {
      show(printed ? t("barcodeLabel.stopped", { count: printed }) : t("barcodeLabel.printFailed"), "error");
    } finally {
      setPrinting(false);
    }
  }

  const close = () => {
    if (!printing) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-label-title"
        className="flex max-h-full w-full max-w-lg flex-col rounded-xl bg-surface p-6 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          print();
        }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="batch-label-title" className="text-lg font-semibold text-foreground">
            {t("barcodeLabel.batchTitle")}
          </h2>
          <button type="button" aria-label={t("common.closeDialog")} onClick={close} disabled={printing} className="text-foreground/40 hover:text-foreground">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <ul className="mb-4 min-h-0 divide-y divide-border overflow-y-auto">
          {products.map((product) => (
            <li key={product.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">{product.name}</p>
                <p className="font-mono text-xs text-foreground/50">{product.barcode}</p>
              </div>
              <input
                type="number"
                min={1}
                max={100}
                value={copies[product.id] ?? "1"}
                onChange={(e) => setCopies((c) => ({ ...c, [product.id]: e.target.value }))}
                disabled={printing}
                aria-label={`${t("barcodeLabel.copies")} — ${product.name}`}
                className="w-20 rounded-lg border border-border bg-surface px-2 py-1.5 text-right text-sm text-foreground"
              />
              <button
                type="button"
                onClick={() => onRemove(product.id)}
                disabled={printing}
                aria-label={`${t("barcodeLabel.remove")} — ${product.name}`}
                title={t("barcodeLabel.remove")}
                className="text-foreground/40 hover:text-danger"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>

        <Button type="submit" disabled={printing || products.length === 0}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          {t("barcodeLabel.printAll", { count: total })}
        </Button>
        <Button type="button" variant="secondary" className="mt-2" onClick={sheet} disabled={printing || products.length === 0}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          {t("barcodeLabel.sheet")}
        </Button>
      </form>
    </div>
  );
}
