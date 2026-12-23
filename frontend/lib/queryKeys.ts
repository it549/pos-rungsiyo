// Query-cache keys shared between the places that read data and the places
// that invalidate it after a write. Keep a key here the moment a second file
// needs it, so the two can't drift apart.
export const queryKeys = {
  products: ["products"],
  customers: ["customers"],
  shopSettings: ["shop-settings"],
  pos: ["pos"],
  mastersSummary: ["masters", "summary"],
  users: ["users"],
  suppliers: ["suppliers"],
  reorder: ["reorder"],
} as const;
