"use client";

import { useEffect, useState, type KeyboardEvent, type RefObject } from "react";
import { Search, X } from "lucide-react";
import { useProducts } from "@/hooks/useProducts";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useTranslation } from "@/components/I18nProvider";
import { api, describeApiError } from "@/lib/api";
import { effectivePrice } from "@/lib/quote";
import { parseQuickAdd } from "@/lib/quickAdd";
import type { Product } from "@/lib/types";

const RESULTS = 20;

/** Move the cursor back to the box, without popping up a tablet's keyboard. */
export function focusPicker(ref: RefObject<HTMLInputElement | null>) {
  if (window.matchMedia("(pointer: fine)").matches) ref.current?.focus({ preventScroll: true });
}

/** One box for scanning and typing: there is no mode to switch. */
export function ProductPicker({
  inputRef,
  onAdd,
  onError,
  money,
  allowNegativeStock,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onAdd: (product: Product, qty: number) => void;
  onError: (message: string) => void;
  money: (n: number) => string;
  allowNegativeStock: boolean;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const { qty, term } = parseQuickAdd(text);
  const query = useDebouncedValue(term, 200);
  const { data } = useProducts(query);
  // Paused products stay out of the pick list; a scan of one says why.
  // Names that start with what was typed come first, then ones already priced.
  const matches = (list?: Product[]) => {
    const head = term.toLowerCase();
    const rank = (p: Product) => (p.name.toLowerCase().startsWith(head) ? 0 : 2) + (p.sellingPrice ? 0 : 1);
    return (list ?? [])
      .filter((p) => p.onSale)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, RESULTS);
  };
  const results = matches(data);
  const fresh = !!data && query === term;

  useEffect(() => focusPicker(inputRef), [inputRef]);

  const soldOut = (p: Product) => p.stock <= 0 && !allowNegativeStock;

  function pick(p: Product) {
    if (soldOut(p)) return onError(`${p.name} — ${t("pos.outOfStock")}`);
    onAdd(p, qty);
    setText("");
    setActive(0);
    focusPicker(inputRef);
  }

  async function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") return setText("");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, Math.min(results.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
      return;
    }
    if (e.key !== "Enter" || !term || e.nativeEvent.isComposing) return;
    e.preventDefault();
    try {
      // Typing fast beats the search: ask again rather than add a stale match.
      const list = fresh ? results : matches(await api.get<Product[]>(`/products?q=${encodeURIComponent(term)}`));
      const exact = list.find((p) => p.barcode === term || p.sku === term);
      const chosen = exact ?? list[fresh ? active : 0];
      if (chosen) pick(chosen);
      else onError(t("pos.noMatch", { query: term }));
    } catch (err) {
      onError(describeApiError(err, t("pos.lookupFailed")));
    }
  }

  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <div className="relative">
        <div className="flex items-center gap-3 rounded-xl border-2 border-brand/40 px-4 py-3 focus-within:border-brand">
          <Search className="h-5 w-5 shrink-0 text-foreground/40" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={t("pos.manualPlaceholder")}
            aria-label={t("pos.manualAria")}
            autoComplete="off"
            className="w-full bg-transparent text-base text-foreground outline-none focus-visible:outline-none! placeholder:text-foreground/40"
          />
          {qty > 1 && <span className="tabular shrink-0 rounded-full bg-brand px-2.5 py-0.5 text-sm font-semibold text-brand-foreground">× {qty}</span>}
          {text && (
            <button
              type="button"
              aria-label={t("pos.clearSearch")}
              onClick={() => {
                setText("");
                focusPicker(inputRef);
              }}
              className="text-foreground/40 hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {term && (
          <div className="absolute z-20 mt-1 max-h-96 w-full overflow-auto rounded-lg border border-border bg-surface shadow-lg">
            {!fresh ? (
              <p className="px-4 py-3 text-sm text-foreground/50">{t("pos.searching")}</p>
            ) : results.length === 0 ? (
              <p className="px-4 py-3 text-sm text-foreground/50">{t("pos.noMatch", { query: term })}</p>
            ) : (
              results.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  ref={
                    i === active
                      ? (el) => {
                          el?.scrollIntoView({ block: "nearest" });
                        }
                      : undefined
                  }
                  disabled={soldOut(p)}
                  onClick={() => pick(p)}
                  className={`flex w-full items-center justify-between gap-3 border-b border-border px-4 py-3 text-left text-sm last:border-b-0 hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 ${i === active ? "bg-brand-soft" : ""}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{p.name}</span>
                    {p.barcode && <span className="block truncate text-xs text-foreground/40">{p.barcode}</span>}
                  </span>
                  <span className="tabular shrink-0 font-semibold text-foreground">{money(effectivePrice(p))}</span>
                  <span className={`w-20 shrink-0 text-right text-xs ${soldOut(p) ? "text-danger" : "text-foreground/40"}`}>
                    {soldOut(p) ? t("pos.outOfStock") : t("pos.inStock", { count: Math.round(p.stock * 1000) / 1000 })}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
      <p className="text-right text-xs text-foreground/40">{t("pos.quickHint")}</p>
    </div>
  );
}
