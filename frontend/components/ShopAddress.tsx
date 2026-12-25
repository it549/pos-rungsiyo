"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/Toast";
import { useTranslation } from "@/components/I18nProvider";
import { api, ApiError } from "@/lib/api";
import type { ShopSettings } from "@/lib/types";

type Area = { subdistrict: string; district: string; province: string };
type Lookup = { name: string; parts: Area & { line1: string; postcode: string } };

/** The company's tax ID and address: filled from the tax ID or a postcode, editable either way. */
export function ShopAddress({ value, onChange }: { value: ShopSettings; onChange: (patch: Partial<ShopSettings>) => void }) {
  const { show } = useToast();
  const { t } = useTranslation();
  const [looking, setLooking] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);

  const taxId = value.gstNumber ?? "";

  async function lookupTaxId(id: string) {
    setLooking(true);
    try {
      const found = await api.get<Lookup>(`/customers/tax-lookup/${id}?source=rd`);
      const p = found.parts;
      setAreas([]);
      onChange({ legalName: found.name, address1: p.line1, address2: p.subdistrict, city: p.district, state: p.province, pincode: p.postcode });
      show(t("settings.company.taxFound", { name: found.name }), "success");
    } catch (err) {
      show(err instanceof ApiError && err.status === 404 ? t("pos.taxNotFound") : t("pos.taxLookupFailed"), "error");
    } finally {
      setLooking(false);
    }
  }

  const fill = (a: Area) => onChange({ address2: a.subdistrict, city: a.district, state: a.province });

  async function lookupPostcode(code: string) {
    try {
      const found = await api.get<Area[]>(`/postcodes/${code}`);
      setAreas(found);
      if (found.length === 1) fill(found[0]);
      // Several subdistricts share the code: fill what they agree on and offer the list.
      else if (found.length > 1) {
        const same = (key: keyof Area) => (found.every((a) => a[key] === found[0][key]) ? found[0][key] : "");
        onChange({ address2: "", city: same("district"), state: same("province") });
      } else show(t("settings.company.postcodeNotFound"), "error");
    } catch {
      show(t("settings.company.postcodeNotFound"), "error");
    }
  }

  return (
    <>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Field
            label={t("settings.tax.gstin")}
            value={taxId}
            maxLength={13}
            inputMode="numeric"
            placeholder="0000000000000"
            className="w-full"
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, "");
              onChange({ gstNumber: next });
              if (next.length === 13 && next !== taxId) lookupTaxId(next);
            }}
          />
        </div>
        <Button type="button" variant="secondary" disabled={looking || taxId.length !== 13} onClick={() => lookupTaxId(taxId)} aria-label={t("pos.findTaxId")}>
          <Search className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      <Field label={t("settings.company.address1")} value={value.address1} onChange={(e) => onChange({ address1: e.target.value })} />
      <Field
        label={t("settings.company.pincode")}
        value={value.pincode ?? ""}
        maxLength={5}
        inputMode="numeric"
        onChange={(e) => {
          const code = e.target.value.replace(/\D/g, "");
          onChange({ pincode: code });
          setAreas([]);
          if (code.length === 5) lookupPostcode(code);
        }}
      />
      {areas.length > 1 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
          {t("settings.company.pickArea")}
          <select
            value={areas.findIndex((a) => a.subdistrict === value.address2 && a.district === value.city)}
            onChange={(e) => fill(areas[Number(e.target.value)])}
            className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-normal text-foreground"
          >
            <option value={-1} disabled>
              {t("settings.company.pickAreaPlaceholder")}
            </option>
            {areas.map((a, i) => (
              <option key={`${a.subdistrict}${a.district}`} value={i}>
                {a.subdistrict} · {a.district} · {a.province}
              </option>
            ))}
          </select>
        </label>
      )}
      <Field label={t("settings.company.address2")} value={value.address2 ?? ""} onChange={(e) => onChange({ address2: e.target.value })} />
      <div className="grid grid-cols-2 gap-4">
        <Field label={t("settings.company.city")} value={value.city ?? ""} onChange={(e) => onChange({ city: e.target.value })} />
        <Field label={t("settings.company.state")} value={value.state ?? ""} onChange={(e) => onChange({ state: e.target.value })} />
      </div>
    </>
  );
}
