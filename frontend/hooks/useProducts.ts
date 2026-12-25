"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";
import { queryKeys } from "@/lib/queryKeys";

export interface ProductInput {
  barcode: string;
  sku?: string;
  name: string;
  category?: string;
  unit?: string;
  purchasePrice: number;
  sellingPrice: number;
  taxRate: number;
  discountType?: "percent" | "amount" | null;
  discountValue?: number;
  stock: number;
  trackSerial?: boolean;
  onSale?: boolean;
  warrantyMonths?: number;
  reorderPoint?: number;
  supplierId?: number | null;
  // Photo: data URL to set, null to remove, omitted to leave unchanged.
  image?: string | null;
  // Online-lookup suggestion; the server fetches it (allow-listed hosts only).
  imageUrl?: string;
}

export function useProducts(search = "") {
  return useQuery({
    queryKey: ["products", search],
    queryFn: () => api.get<Product[]>(`/products${search ? `?q=${encodeURIComponent(search)}` : ""}`),
  });
}

export const PRODUCT_PAGE_SIZE = 50;

// Empty string means "any".
export interface ProductFilters {
  status: "" | "on" | "off";
  stock: "" | "in" | "out";
  priced: "" | "yes" | "no";
}

export function useProductPage(search: string, page: number, filters: ProductFilters) {
  const params = new URLSearchParams({ limit: String(PRODUCT_PAGE_SIZE), offset: String(page * PRODUCT_PAGE_SIZE) });
  if (search) params.set("q", search);
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return useQuery({
    queryKey: ["products", "page", search, page, filters],
    queryFn: () => api.getPage<Product>(`/products?${params}`),
    // Keep the current rows on screen while the next page loads.
    placeholderData: keepPreviousData,
  });
}

export function useLowStock() {
  return useQuery({
    queryKey: ["products", "low-stock"],
    queryFn: () => api.get<{ threshold: number; products: Product[] }>("/products/low-stock"),
    refetchInterval: 30_000,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ProductInput) => api.post<Product>("/products", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.products }),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ProductInput> }) =>
      api.put<Product>(`/products/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.products }),
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/products/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.products }),
  });
}
