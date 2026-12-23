"use client";

import { useTranslation } from "@/components/I18nProvider";
import { COMPANY_NAME, UPSTREAM_NAME, UPSTREAM_URL } from "@/lib/brand";

export function BrandFooter({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <p className={`text-center text-[11px] leading-tight text-foreground/40 ${className ?? ""}`}>
      {COMPANY_NAME}
      <br />
      {t("brand.basedOn")}{" "}
      <a
        href={UPSTREAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-foreground/60 hover:text-brand hover:underline"
      >
        {UPSTREAM_NAME}
      </a>{" "}
      (AGPL-3.0). {t("brand.sourceCode")}
    </p>
  );
}
