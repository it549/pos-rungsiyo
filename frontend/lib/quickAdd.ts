// What the till's search box holds: an optional "3*" quantity, then the search.
export function parseQuickAdd(text: string): { qty: number; term: string } {
  const m = /^\s*(\d{1,4})\s*[*×]\s*(.*)$/.exec(text);
  const qty = m ? Number(m[1]) : 1;
  return { qty: qty || 1, term: (m ? m[2] : text).trim() };
}
