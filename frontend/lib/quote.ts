import type { CartItem, Product, ShopSettings } from "./types";
import { round2 } from "./format";

// A product's standing per-product discount (set in Inventory) is applied
// before anything else — this is the price actually charged for one unit.
// Mirrors backend/src/lib/pricing.js's `effectivePrice` exactly.
export function effectivePrice(product: Product): number {
  const { discountType, discountValue } = product;
  if (!discountType || !discountValue) return product.sellingPrice;
  if (discountType === "percent") {
    const pct = Math.min(100, Math.max(0, discountValue));
    return round2(product.sellingPrice * (1 - pct / 100));
  }
  const amt = Math.min(product.sellingPrice, Math.max(0, discountValue));
  return round2(product.sellingPrice - amt);
}

export interface QuoteInput {
  cart: CartItem[];
  discountType: "percent" | "amount" | null;
  discountValue: number;
  settings: ShopSettings | undefined;
}

export interface Quote {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
}

// Client-side preview of the sale totals. Mirrors the backend pricing engine
// (backend/src/lib/pricing.js) so the cashier sees accurate numbers before
// checkout — the server always recomputes authoritatively on submit.
//
// `sellingPrice` is the MRP — legally GST-inclusive in India, not a
// pre-tax price GST gets added to — so GST is backed OUT of the inclusive
// total for the on-screen breakup, never added on top of it.
export function quoteSale({ cart, discountType, discountValue, settings }: QuoteInput): Quote {
  const gstEnabled = !!settings?.gstEnabled;
  const effectivePrices = cart.map((c) => effectivePrice(c.product));
  const bases = cart.map((c, i) => round2(effectivePrices[i] * c.quantity));
  const subtotal = round2(bases.reduce((a, b) => a + b, 0));

  let discountAmount = 0;
  if (discountType === "percent") discountAmount = round2(subtotal * (Math.min(discountValue, 100) / 100));
  else if (discountType === "amount") discountAmount = round2(Math.min(discountValue, subtotal));
  discountAmount = Math.max(0, Math.min(discountAmount, subtotal));

  const byRate = new Map<number, number>();
  cart.forEach((c, i) => {
    const share = subtotal > 0 ? bases[i] / subtotal : 0;
    const discountedBase = round2(bases[i] - round2(discountAmount * share)); // still inclusive
    const rate = gstEnabled ? c.product.taxRate || settings?.defaultTaxRate || 0 : 0;
    if (rate > 0) byRate.set(rate, round2((byRate.get(rate) || 0) + discountedBase));
  });
  const taxAmount = round2([...byRate].reduce((sum, [rate, incl]) => sum + round2(incl - incl / (1 + rate / 100)), 0));

  const total = round2(subtotal - discountAmount); // tax is already included, not added again

  return { subtotal, discountAmount, taxAmount, total };
}
