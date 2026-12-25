"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { useTranslation } from "@/components/I18nProvider";
import { api } from "@/lib/api";
import type { ShopSettings } from "@/lib/types";

// Shows the same HTML the backend prints, filled with a made-up bill.
export function ReceiptPreview({ header, footer, settings }: { header: string; footer: string; settings: ShopSettings }) {
  const { t } = useTranslation();
  const [html, setHtml] = useState("");
  const [height, setHeight] = useState(480);

  useEffect(() => {
    let cancelled = false;
    // Wait for a pause in typing before asking again.
    const timer = setTimeout(async () => {
      try {
        const res = await api.post<{ html: string }>("/print/preview", { receiptHeader: header, receiptFooter: footer });
        if (!cancelled) setHtml(res.html);
      } catch {
        // Keep the last preview; saving reports its own errors.
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [header, footer, settings]);

  return (
    <Card className="max-w-full shrink-0 overflow-x-auto p-4">
      <h3 className="text-sm font-semibold text-foreground">{t("settings.receipt.preview")}</h3>
      <p className="mt-1 max-w-[80mm] text-xs text-foreground/60">{t("settings.receipt.previewDesc")}</p>
      {/* Scripts stay off; same-origin only lets us read the height. */}
      <iframe
        title={t("settings.receipt.preview")}
        srcDoc={html}
        sandbox="allow-same-origin"
        onLoad={(e) => setHeight(e.currentTarget.contentDocument?.body.scrollHeight || 480)}
        className="mt-3 box-content block w-[80mm] rounded border border-border bg-white"
        style={{ height }}
      />
    </Card>
  );
}
