"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/Toast";
import { useTranslation } from "@/components/I18nProvider";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { api, ApiError } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import type { Customer } from "@/lib/types";

export interface BillCustomer {
  /** The saved customer, or null for a cash sale / a name typed for this bill only. */
  customer: Customer | null;
  name: string;
  taxId: string;
  branch: string;
  address: string;
}

export const CASH_SALE: BillCustomer = { customer: null, name: "", taxId: "", branch: "00000", address: "" };

export const billCustomer = (c: Customer): BillCustomer => ({
  customer: c,
  name: c.name,
  taxId: c.gstin ?? "",
  branch: c.branchCode || "00000",
  address: c.address ?? "",
});

type TaxLookup = { source: "customer" | "rd"; customer: Customer | null; name: string; address: string; branchCode: string };

export function CustomerCard({ value, onChange, showTax }: { value: BillCustomer; onChange: (v: BillCustomer) => void; showTax: boolean }) {
  const { show } = useToast();
  const { t } = useTranslation();
  const [looking, setLooking] = useState(false);

  const term = useDebouncedValue(value.customer ? "" : value.name.trim(), 200);
  const { data: matches } = useQuery({
    queryKey: [...queryKeys.customers, "search", term],
    queryFn: () => api.get<Customer[]>(`/customers?q=${encodeURIComponent(term)}`),
    enabled: term.length > 1,
  });
  const [dismissed, setDismissed] = useState("");
  const open = !value.customer && term.length > 1 && term === value.name.trim() && term !== dismissed && !!matches?.length;

  async function lookup(taxId: string, branch: string) {
    setLooking(true);
    try {
      const found = await api.get<TaxLookup>(`/customers/tax-lookup/${taxId}?branch=${branch || "00000"}`);
      onChange(
        found.customer
          ? billCustomer(found.customer)
          : { customer: null, taxId, name: found.name, address: found.address, branch: found.branchCode }
      );
      setDismissed(found.name);
      show(t("pos.customerFound", { name: found.name }), "success");
    } catch (err) {
      show(err instanceof ApiError && err.status === 404 ? t("pos.taxNotFound") : t("pos.taxLookupFailed"), "error");
    } finally {
      setLooking(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">{t("pos.customer")}</h2>
        {(value.name || value.taxId || value.address) && (
          <button type="button" onClick={() => onChange(CASH_SALE)} className="inline-flex items-center gap-1 text-xs text-foreground/60 hover:text-foreground">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            {t("pos.backToCashSale")}
          </button>
        )}
      </div>

      <div className="relative">
        <Field
          label={t("pos.companyName")}
          value={value.name}
          // Editing the name of a picked customer starts over: it is someone else.
          onChange={(e) => onChange(value.customer ? { ...CASH_SALE, name: e.target.value } : { ...value, name: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape") setDismissed(value.name.trim());
          }}
          placeholder={t("pos.walkIn")}
          autoComplete="off"
          className="w-full"
        />
        {open && (
          <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-border bg-surface shadow-lg">
            {matches.slice(0, 8).map((c) => (
              <li key={c.id} className="border-b border-border last:border-b-0">
                <button type="button" onClick={() => onChange(billCustomer(c))} className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-surface-muted">
                  <span className="font-medium text-foreground">{c.name}</span>
                  <span className="text-xs text-foreground/50">{[c.gstin, c.phone].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showTax && (
        <>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field
                label={t("pos.customerGstin")}
                value={value.taxId}
                maxLength={13}
                inputMode="numeric"
                placeholder="0000000000000"
                className="w-full"
                onChange={(e) => {
                  const taxId = e.target.value.replace(/\D/g, "");
                  onChange({ ...value, taxId });
                  // A complete new number fetches the company straight away.
                  if (taxId.length === 13 && value.taxId !== taxId) lookup(taxId, value.branch);
                }}
              />
            </div>
            <Button type="button" variant="secondary" disabled={looking || value.taxId.length !== 13} onClick={() => lookup(value.taxId, value.branch)} aria-label={t("pos.findTaxId")}>
              <Search className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {value.taxId && (
            <Field
              label={t("pos.branch")}
              value={value.branch}
              maxLength={5}
              inputMode="numeric"
              onChange={(e) => onChange({ ...value, branch: e.target.value.replace(/\D/g, "") })}
              onBlur={() => onChange({ ...value, branch: value.branch.padStart(5, "0") })}
            />
          )}
          {looking && <p className="text-xs text-foreground/50">{t("pos.searching")}</p>}
          {(value.taxId || value.address) && (
            <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
              {t("pos.address")}
              <textarea
                rows={3}
                value={value.address}
                onChange={(e) => onChange({ ...value, address: e.target.value })}
                className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-normal text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </label>
          )}
        </>
      )}
    </Card>
  );
}
