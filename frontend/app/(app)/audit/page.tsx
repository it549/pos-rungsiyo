"use client";

import { useState } from "react";
import { DateFilter } from "@/components/DateFilter";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { EmptyState, PageHeader } from "@/components/ui/Bits";
import { useTranslation } from "@/components/I18nProvider";
import { useMe } from "@/hooks/useAuth";
import { AUDIT_PAGE_SIZE, useAuditLog, type AuditFilter, type AuditRow } from "@/hooks/useAudit";
import { localeOf, type TranslationKey } from "@/lib/i18n";
import { isAdmin } from "@/lib/perm";

// Every action the server records (see backend/src/lib/audit.js callers).
const ACTIONS = [
  "LOGIN_FAILED", "PASSWORD_CHANGED", "USER_CREATED", "USER_UPDATED",
  "DISCOUNT_APPLIED", "RETURN_PROCESSED", "DUE_SETTLED",
  "PRICE_CHANGED", "BARCODE_CHANGED", "STOCK_ADJUSTED", "STOCK_RECEIVED", "PRODUCTS_IMPORTED", "PRICES_IMPORTED", "PRODUCT_DELETED",
  "SETTINGS_CHANGED",
] as const;

// Record types, field names and coded values that have a translated label;
// anything else shows as stored.
const ENTITIES = ["Product", "User", "Customer", "Invoice", "Return", "PurchaseOrder", "ShopSettings"] as const;

const FIELDS: Record<string, TranslationKey> = {
  name: "audit.field.name", role: "audit.field.role", active: "audit.field.active", permissions: "audit.field.permissions",
  maxDiscountPercent: "audit.field.maxDiscountPercent", email: "audit.field.email", purchasePrice: "audit.field.purchasePrice",
  sellingPrice: "audit.field.sellingPrice", discountType: "audit.field.discountType", discountValue: "audit.field.discountValue",
  discountAmount: "audit.field.discountAmount", subtotal: "audit.field.subtotal", stock: "audit.field.stock",
  invoiceNumber: "audit.field.billNumber", billNumber: "audit.field.billNumber", totalRefund: "audit.field.totalRefund",
  refundMethod: "audit.field.refundMethod", totalDue: "audit.field.totalDue", amount: "audit.field.amount",
  barcode: "audit.field.barcode", sku: "audit.field.sku", number: "audit.field.number", items: "audit.field.items",
  total: "audit.field.total", committed: "audit.field.committed", errors: "audit.field.errors", duplicates: "audit.field.duplicates",
  shopName: "settings.company.shopName", legalName: "settings.company.legalName", address1: "settings.company.address1",
  address2: "settings.company.address2", city: "settings.company.city", state: "settings.company.state",
  pincode: "settings.company.pincode", phone: "settings.company.phone", currencyCode: "settings.company.currency",
  currencySymbol: "audit.field.currencySymbol", lowStockThreshold: "settings.company.lowStockAlert",
  allowNegativeStock: "settings.company.allowNegativeStock", gstEnabled: "settings.tax.enableGst",
  showGst: "settings.tax.showGstBreakdown", gstNumber: "settings.tax.gstin", defaultGstRate: "settings.tax.defaultGstRate",
  autoPrintReceipt: "settings.receipt.autoPrint", receiptHeader: "settings.receipt.headerLabel",
  receiptFooter: "settings.receipt.footerLabel",
};

const VALUES: Record<string, Record<string, TranslationKey>> = {
  role: { admin: "role.admin", cashier: "role.cashier" },
  refundMethod: { CASH: "payment.cash", CARD: "payment.card", CREDIT: "payment.credit", DUE_ADJUST: "payment.dueAdjust", BILL_OFFSET: "audit.value.billOffset" },
  discountType: { percent: "audit.value.percent", amount: "audit.value.amount" },
  permissions: {
    discount: "team.perm.discount", returns: "team.perm.returns", inventory: "team.perm.inventory",
    customers: "team.perm.customers", purchasing: "team.perm.purchasing", reports: "team.perm.reports",
  },
};

const REASONS: Record<string, TranslationKey> = {
  "priced at the counter": "audit.reason.pricedAtCounter",
  "password reset": "audit.reason.passwordReset",
  "signature uploaded": "audit.reason.signatureUploaded",
  "signature removed": "audit.reason.signatureRemoved",
};

const NO_FILTER: AuditFilter = { action: "", actor: "", from: "", to: "" };

export default function AuditPage() {
  const { t, language } = useTranslation();
  const { data: me } = useMe();
  const [filter, setFilter] = useState<AuditFilter>(NO_FILTER);
  const [page, setPage] = useState(0);
  const { data, isLoading, isError } = useAuditLog(filter, page);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / AUDIT_PAGE_SIZE));

  const change = (patch: Partial<AuditFilter>) => {
    setFilter({ ...filter, ...patch });
    setPage(0);
  };
  const actionLabel = (action: string) =>
    (ACTIONS as readonly string[]).includes(action) ? t(`audit.action.${action}` as TranslationKey) : action;

  if (me && !isAdmin(me)) return <EmptyState title={t("audit.adminOnly")} />;

  return (
    <div>
      <PageHeader title={t("audit.title")} subtitle={t("audit.subtitle")} />
      <div className="card-surface p-5">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("audit.colAction")}
            <select
              value={filter.action}
              onChange={(e) => change({ action: e.target.value })}
              className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-normal text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="">{t("audit.allActions")}</option>
              {ACTIONS.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
            </select>
          </label>
          <Field label={t("audit.colActor")} value={filter.actor} onChange={(e) => change({ actor: e.target.value })} />
          <DateFilter label={t("audit.from")} value={filter.from} onChange={(from) => change({ from })} />
          <DateFilter label={t("audit.to")} value={filter.to} onChange={(to) => change({ to })} />
        </div>

        {isLoading && <p className="text-foreground-muted">{t("common.loading")}</p>}
        {isError && <p className="text-danger">{t("audit.loadFailed")}</p>}
        {data && data.items.length === 0 && <EmptyState title={t("audit.empty")} />}
        {data && data.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-foreground-muted">
                <tr>
                  <th className="py-2 pr-4">{t("audit.colTime")}</th>
                  <th className="py-2 pr-4">{t("audit.colActor")}</th>
                  <th className="py-2 pr-4">{t("audit.colAction")}</th>
                  <th className="py-2">{t("audit.colDetails")}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id} className="border-t border-border align-top">
                    <td className="whitespace-nowrap py-2.5 pr-4 text-foreground-muted">{new Date(row.occurredAt).toLocaleString(localeOf(language))}</td>
                    <td className="py-2.5 pr-4">{row.actorName}{row.ip && <div className="text-xs text-foreground-muted">{row.ip}</div>}</td>
                    <td className="py-2.5 pr-4 font-medium">{actionLabel(row.action)}</td>
                    <td className="py-2.5"><Details row={row} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > AUDIT_PAGE_SIZE && (
          <nav aria-label={t("audit.pages")} className="mt-4 flex items-center justify-end gap-2 text-sm text-foreground-muted">
            <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("inventory.prevPage")}</Button>
            <span className="tabular-nums">{page + 1} / {pages}</span>
            <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>{t("inventory.nextPage")}</Button>
          </nav>
        )}
      </div>
    </div>
  );
}

// "field: old → new" for edits, "field: value" for everything else.
function Details({ row }: { row: AuditRow }) {
  const { t } = useTranslation();
  const keys = Object.keys({ ...row.before, ...row.after });
  const entity = (ENTITIES as readonly string[]).includes(row.entityType)
    ? t(`audit.entity.${row.entityType}` as TranslationKey)
    : row.entityType;
  const show = (key: string, value: unknown): string => {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "boolean") return t(value ? "audit.value.yes" : "audit.value.no");
    if (Array.isArray(value)) return value.map((v) => (v?.name ? `${v.name} × ${v.quantity}` : JSON.stringify(v))).join(", ");
    if (typeof value === "object") return JSON.stringify(value);
    const labels = VALUES[key];
    if (!labels) return String(value);
    // Permissions are stored as a comma-separated list.
    return String(value).split(",").map((v) => (labels[v] ? t(labels[v]) : v)).join(", ");
  };
  // Settings are one record, so its id says nothing.
  const subject = row.entityName ?? (row.entityType === "ShopSettings" || row.entityId === "bulk" || row.entityId === "unknown" ? "" : `#${row.entityId}`);

  return (
    <div className="space-y-0.5 break-words">
      <div className="text-xs text-foreground-muted">{entity} {subject}</div>
      {keys.map((key) => (
        <div key={key}>
          <span className="text-foreground-muted">{FIELDS[key] ? t(FIELDS[key]) : key}: </span>
          {row.before && key in row.before && show(key, row.before[key])}
          {row.before && key in row.before && row.after && key in row.after && " → "}
          {row.after && key in row.after && show(key, row.after[key])}
        </div>
      ))}
      {row.reason && <div className="text-foreground-muted">{REASONS[row.reason] ? t(REASONS[row.reason]) : row.reason}</div>}
    </div>
  );
}
