"use client";

import { useState } from "react";
import { PackagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/Toast";
import { useTranslation } from "@/components/I18nProvider";
import { useProductPage, useUpdateProduct } from "@/hooks/useProducts";
import { ApiError } from "@/lib/api";
import type { Product } from "@/lib/types";

// A scanned code that matches nothing is usually the manufacturer barcode of a
// product already in the catalog, so offer to attach it before creating a new one.
export function AssignBarcodeModal({ code, onClose, onAddNew }: { code: string; onClose: () => void; onAddNew: () => void }) {
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState<Product | null>(null);
  const term = search.trim();
  const { data } = useProductPage(term, 0, { status: "", stock: "", priced: "" });
  const update = useUpdateProduct();
  const { show } = useToast();
  const { t } = useTranslation();

  async function assign(product: Product) {
    try {
      await update.mutateAsync({ id: product.id, data: { barcode: code } });
      show(t("assignBarcode.done", { name: product.name }), "success");
      onClose();
    } catch (err) {
      show(err instanceof ApiError ? err.message : t("assignBarcode.failed"), "error");
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="assign-barcode-title" className="flex max-h-full w-full max-w-lg flex-col gap-4 rounded-xl bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="assign-barcode-title" className="text-lg font-semibold text-foreground">{t("assignBarcode.title")}</h2>
            <p className="font-mono text-sm text-foreground/70">{code}</p>
          </div>
          <button type="button" aria-label={t("common.closeDialog")} onClick={onClose} className="text-foreground/40 hover:text-foreground">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {target ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-foreground">{t("assignBarcode.confirm", { name: target.name })}</p>
            <p className="text-sm text-foreground/60">{t("assignBarcode.replaces", { barcode: target.barcode })}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setTarget(null)}>{t("productModal.cancel")}</Button>
              <Button autoFocus disabled={update.isPending} onClick={() => assign(target)}>{t("assignBarcode.save")}</Button>
            </div>
          </div>
        ) : (
          <>
            <Field label={t("assignBarcode.search")} autoFocus value={search} onChange={(e) => setSearch(e.target.value)} />
            {term && data && (
              <ul className="max-h-64 divide-y divide-foreground/10 overflow-y-auto">
                {data.items.slice(0, 20).map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setTarget(p)} className="w-full px-2 py-2.5 text-left hover:bg-foreground/5">
                      <span className="block text-sm text-foreground">{p.name}</span>
                      <span className="block font-mono text-xs text-foreground-muted">{[p.sku, p.barcode].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                ))}
                {data.items.length === 0 && <li className="px-2 py-2.5 text-sm text-foreground-muted">{t("assignBarcode.none")}</li>}
              </ul>
            )}
            <Button variant="secondary" onClick={onAddNew}>
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              {t("assignBarcode.addNew")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
