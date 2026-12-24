// Sets selling prices of EXISTING products from a CSV/XLSX file. It never
// creates products and never touches stock. A row with an empty price is left
// alone, so a half-filled price sheet can be uploaded as work progresses.
const prisma = require('./prisma');
const { parseRows } = require('./bulkImport');
const { httpError } = require('./http');

const trimZeros = (v) => String(v ?? '').replace(/^0+(?=\d)/, '');

async function importPrices(buffer, format, { dryRun }) {
  const rows = await parseRows(buffer, format, ['selling_price']);
  if (rows.length && !['sku', 'barcode', 'product_id'].some((c) => c in rows[0].fields)) {
    throw httpError('The header needs sku, barcode or product_id next to selling_price', 400);
  }
  const products = await prisma.product.findMany({ select: { id: true, sku: true, barcode: true, name: true, sellingPrice: true } });
  const byId = new Map(products.map((p) => [String(p.id), p]));
  const bySku = new Map(products.filter((p) => p.sku).map((p) => [p.sku, p]));
  const byBarcode = new Map(products.map((p) => [p.barcode, p]));

  // Spreadsheets drop leading zeros ("042" -> 42), so a product_id from our
  // own sheet is trusted when the code next to it agrees apart from those.
  const find = (f) => {
    const own = byId.get(f.product_id);
    if (own && (!f.sku || trimZeros(f.sku) === trimZeros(own.sku))) return own;
    return bySku.get(f.sku) || byBarcode.get(f.barcode);
  };

  const results = [];
  const updates = [];
  const seen = new Set();
  let skipped = 0;
  for (const { number, fields } of rows) {
    if (!fields.selling_price) { skipped++; continue; }
    const product = find(fields);
    const push = (outcome, message = '') => results.push({ row: number, name: product?.name || fields.name || '', outcome, message });
    const price = Number(fields.selling_price.replace(/,/g, ''));
    if (!product) { push('ERROR', `no product with code ${fields.sku || fields.barcode || fields.product_id}`); continue; }
    if (!Number.isFinite(price) || price < 0 || price > 1e9) { push('ERROR', `"${fields.selling_price}" is not a valid price`); continue; }
    if (seen.has(product.id)) { push('DUPLICATE', 'this product is already priced earlier in the file'); continue; }
    seen.add(product.id);
    const rounded = Math.round(price * 100) / 100;
    if (rounded === product.sellingPrice) { skipped++; continue; }
    updates.push({ id: product.id, sellingPrice: rounded });
    push(dryRun ? 'VALID' : 'COMMITTED', `${product.sellingPrice} -> ${rounded}`);
  }

  if (!dryRun && updates.length) {
    await prisma.$transaction(
      async (tx) => {
        for (const { id, sellingPrice } of updates) await tx.product.update({ where: { id }, data: { sellingPrice } });
      },
      { timeout: 120000, maxWait: 10000 }
    );
  }
  const count = (o) => results.filter((r) => r.outcome === o).length;
  return {
    dryRun,
    total: rows.length,
    committed: count('COMMITTED'),
    valid: count('VALID'),
    errors: count('ERROR'),
    duplicates: count('DUPLICATE'),
    skipped,
    results,
  };
}

module.exports = { importPrices };
