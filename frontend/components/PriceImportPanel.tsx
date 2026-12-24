"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/components/I18nProvider";
import { api, ApiError } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

interface Report {
  dryRun: boolean; total: number; committed: number; valid: number; errors: number; duplicates: number; skipped: number;
  results: { row: number; name: string; outcome: "COMMITTED" | "VALID" | "ERROR" | "DUPLICATE"; message: string }[];
}

// Upload selling prices for existing products: preview first, then apply.
export function PriceImportPanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(dryRun: boolean) {
    if (!file) return;
    const ext = file.name.toLowerCase().split(".").pop();
    if (ext !== "csv" && ext !== "xlsx") return setError(t("bulkImport.errFile"));
    setError("");
    setBusy(true);
    try {
      setReport(await api.uploadRaw<Report>(`/products/prices?format=${ext}${dryRun ? "&dry_run=1" : ""}`, file));
      if (!dryRun) qc.invalidateQueries({ queryKey: queryKeys.products });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("bulkImport.errProcess"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card-surface rise p-5" aria-label={t("priceImport.title")}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t("priceImport.title")}</h2>
        <Button variant="ghost" onClick={onClose}>{t("bulkImport.hide")}</Button>
      </div>
      <p className="mb-3 text-sm text-foreground-muted">
        {t("priceImport.help")}{" "}
        <a href="/api/products/prices/sheet.csv" download className="inline-flex items-center gap-1 font-medium text-brand underline-offset-2 hover:underline">
          <Download className="h-3.5 w-3.5" aria-hidden="true" />{t("priceImport.download")}
        </a>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input type="file" accept=".csv,.xlsx" aria-label={t("priceImport.file")} className="text-sm" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setReport(null); setError(""); }} />
        <Button variant="secondary" disabled={!file || busy} onClick={() => run(true)}>{t("bulkImport.preview")}</Button>
        {report?.dryRun && report.valid > 0 && (
          <Button disabled={busy} onClick={() => run(false)}><FileUp className="h-4 w-4" aria-hidden="true" />{t("priceImport.apply", { count: report.valid })}</Button>
        )}
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {report && (
        <div className="mt-4 text-sm">
          <p role="status">
            {t(report.dryRun ? "priceImport.previewSummary" : "priceImport.doneSummary", { count: report.dryRun ? report.valid : report.committed, skipped: report.skipped, errors: report.errors + report.duplicates })}
          </p>
          {report.results.length > 0 && (
            <ul className="mt-2 max-h-72 divide-y divide-border overflow-auto rounded-xl border border-border">
              {/* Problems first; a long list is cut so the page stays usable. */}
              {[...report.results].sort((a, b) => Number(a.outcome === "VALID" || a.outcome === "COMMITTED") - Number(b.outcome === "VALID" || b.outcome === "COMMITTED")).slice(0, 200).map((r) => (
                <li key={r.row} className="flex gap-3 p-2">
                  <span className="tabular w-12 shrink-0 text-foreground-muted">{r.row}</span>
                  <span className="min-w-0 flex-1 truncate">{r.name || "—"}</span>
                  <span className={r.outcome === "ERROR" || r.outcome === "DUPLICATE" ? "text-danger" : "tabular text-foreground-muted"}>{r.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
