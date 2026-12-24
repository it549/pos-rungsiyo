"use client";

import { useRef } from "react";
import { Calendar, X } from "lucide-react";
import { useTranslation } from "@/components/I18nProvider";
import { localeOf } from "@/lib/i18n";

// A date picker whose closed state reads in the app's language ("24 ธ.ค. 2569").
// A native date input follows the browser's locale instead, so it stays hidden
// and only supplies the calendar and the yyyy-mm-dd value.
export function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { t, language } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const shown = value
    ? new Date(`${value}T00:00:00`).toLocaleDateString(localeOf(language), { day: "numeric", month: "short", year: "numeric" })
    : t("audit.pickDate");

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <div className="relative flex items-center rounded-lg border border-border bg-surface focus-within:ring-2 focus-within:ring-brand">
        <button
          type="button"
          aria-label={`${label}: ${shown}`}
          onClick={() => input.current?.showPicker()}
          className="flex flex-1 items-center gap-2 px-3 py-2.5 text-left focus:outline-none"
        >
          <Calendar className="h-4 w-4 text-foreground-muted" aria-hidden="true" />
          <span className={value ? "text-foreground" : "text-foreground-muted"}>{shown}</span>
        </button>
        {value && (
          <button type="button" aria-label={t("audit.clearDate")} onClick={() => onChange("")} className="px-2 text-foreground-muted hover:text-foreground">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <input ref={input} type="date" value={value} onChange={(e) => onChange(e.target.value)} tabIndex={-1} aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0" />
      </div>
    </div>
  );
}
