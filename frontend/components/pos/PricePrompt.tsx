"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/Toast";
import { useTranslation } from "@/components/I18nProvider";
import { api, describeApiError } from "@/lib/api";
import type { Product } from "@/lib/types";

// Asks for the price of an unpriced item. The answer is saved on the product,
// so it is only ever asked once.
export function PricePrompt({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: (priced: Product) => void }) {
  const { t } = useTranslation();
  const { show } = useToast();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const price = Number(value);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!(price > 0) || busy) return;
    setBusy(true);
    try {
      onDone(await api.post<Product>(`/products/${product.id}/price`, { sellingPrice: price }));
    } catch (err) {
      show(describeApiError(err, t("price.failed")), "error");
      setBusy(false);
    }
  }

  return (
    <Modal title={t("price.title")} onClose={onClose} size="sm">
      <form onSubmit={save} className="flex flex-col gap-4">
        <p className="text-sm">
          <span className="font-medium">{product.name}</span>
          {product.unit && <span className="text-foreground-muted"> / {product.unit}</span>}
        </p>
        <Field label={t("price.label")} type="number" inputMode="decimal" min="0.01" step="0.01" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
        <p className="text-xs text-foreground-muted">{t("price.hint")}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{t("price.cancel")}</Button>
          <Button type="submit" disabled={!(price > 0) || busy}>{t("price.save")}</Button>
        </div>
      </form>
    </Modal>
  );
}
