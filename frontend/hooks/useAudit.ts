"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const AUDIT_PAGE_SIZE = 50;

export interface AuditRow {
  id: string;
  occurredAt: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  entityName: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  ip: string | null;
}

export interface AuditFilter { action: string; actor: string; from: string; to: string }

export function useAuditLog(filter: AuditFilter, page: number) {
  const params = new URLSearchParams({ limit: String(AUDIT_PAGE_SIZE), offset: String(page * AUDIT_PAGE_SIZE) });
  for (const [key, value] of Object.entries(filter)) if (value) params.set(key, value);
  return useQuery({
    queryKey: ["audit", filter, page],
    queryFn: () => api.getPage<AuditRow>(`/audit?${params}`),
    placeholderData: keepPreviousData,
  });
}
