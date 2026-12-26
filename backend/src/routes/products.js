const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { audit, changes } = require('../lib/audit');
const { requireAuth, requirePerm } = require('../middleware/auth');
const { saveProductImage, fetchRemoteProductImage, readProductImage, NAME_RE: IMAGE_NAME_RE } = require('../lib/productImages');
const { lookupProducts } = require('../lib/productLookup');
const { importProducts, sampleCsv, COLUMNS } = require('../lib/bulkImport');
const { importPrices } = require('../lib/priceImport');

const router = express.Router();
router.use(requireAuth);

// No `.default()` here on purpose — see settings.js for why. `.default()`
// fires whenever a key is absent, which would make `productSchema.partial()`
// silently reset taxRate/discountValue/stock to 0 on any partial update
// that omits them (e.g. the Inventory "adjust stock" quick action, which
// only ever sends `{ stock }`). `createSchema` adds the defaults back for
// the POST (create) route, where every field really is required-or-defaulted.
const fields = {
  barcode: z.string().trim().min(1).max(64),
  // Optional key used only to link this product to an external system over
  // the External Stock API (see routes/external.js) — most products never
  // set this. Empty string normalizes to null (Prisma's unique index on a
  // nullable column allows any number of nulls, but not two empty strings).
  sku: z
    .string()
    .trim()
    .max(64)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? v : null)),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().max(80).optional().or(z.literal('')),
  unit: z.string().trim().max(10).optional().or(z.literal('')),
  purchasePrice: z.number().min(0),
  sellingPrice: z.number().min(0),
  taxRate: z.number().min(0).max(100),
  // A standing per-product discount — either a percent (capped at 100) or a
  // flat currency amount (capped against sellingPrice, checked in the
  // route below since that needs both fields together, not just one).
  discountType: z.enum(['percent', 'amount']).nullish(),
  discountValue: z.number().min(0),
  stock: z.number().min(0).max(1_000_000),
  trackSerial: z.boolean(),
  onSale: z.boolean(),
  warrantyMonths: z.number().int().min(0).max(240),
  reorderPoint: z.number().min(0).max(1_000_000),
  supplierId: z.number().int().positive().nullable(),
  // Photo: a PNG/JPEG/WebP data URL to set it, null to remove it. `imageUrl` is
  // the online-lookup suggestion (allow-listed hosts only, fetched server-side).
  image: z.string().max(1_200_000).nullable(),
  imageUrl: z.string().url().max(500),
};
const createSchema = z.object({
  ...fields,
  taxRate: fields.taxRate.default(0),
  discountValue: fields.discountValue.default(0),
  stock: fields.stock.default(0),
  trackSerial: fields.trackSerial.default(false),
  onSale: fields.onSale.default(true),
  warrantyMonths: fields.warrantyMonths.default(0),
  reorderPoint: fields.reorderPoint.default(0),
  supplierId: fields.supplierId.default(null),
  image: fields.image.optional(),
  imageUrl: fields.imageUrl.optional(),
});
const updateSchema = z.object(fields).partial();

// Turns the transient `image` / `imageUrl` request fields into Product.imageFile.
// Mutates and returns `data`. Throws {status} on a bad upload.
async function applyImage(data) {
  const { image, imageUrl } = data;
  delete data.image;
  delete data.imageUrl;
  if (image === null) data.imageFile = null;
  else if (typeof image === 'string') data.imageFile = saveProductImage(image);
  else if (imageUrl) {
    const name = await fetchRemoteProductImage(imageUrl);
    if (name) data.imageFile = name;
  }
  return data;
}

// GET /api/products/image/:name — serves a stored product photo (content-hash
// names, so immutable and safe to cache in the signed-in browser).
function serveImage(req, res) {
  const buf = IMAGE_NAME_RE.test(req.params.name) ? readProductImage(req.params.name) : null;
  if (!buf) return res.status(404).json({ error: 'Not found' });
  res.set('Cache-Control', 'private, max-age=31536000, immutable');
  res.set('X-Content-Type-Options', 'nosniff');
  res.type(req.params.name.endsWith('.png') ? 'image/png' : req.params.name.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
  res.send(buf);
}

function normalizeDiscount(data) {
  // A discountType with no value (or vice versa) doesn't make sense —
  // treat "no type" as "no discount" regardless of what discountValue holds.
  if (!data.discountType) {
    if ('discountType' in data || 'discountValue' in data) {
      data.discountType = null;
      data.discountValue = 0;
    }
    return data;
  }
  if (data.discountType === 'percent' && data.discountValue > 100) {
    throw httpError('Percent discount cannot exceed 100', 400);
  }
  if (data.discountType === 'amount' && data.sellingPrice != null && data.discountValue > data.sellingPrice) {
    throw httpError('Flat discount cannot exceed the selling price', 400);
  }
  return data;
}

// Optional list filters; a value that is not listed here is ignored.
const FILTERS = {
  status: { on: { onSale: true }, off: { onSale: false } },
  stock: { in: { stock: { gt: 0 } }, out: { stock: { lte: 0 } } },
  priced: { yes: { sellingPrice: { gt: 0 } }, no: { sellingPrice: 0 } },
};

// GET /api/products?q=search&status=on|off&stock=in|out&priced=yes|no
router.get('/', async (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const and = Object.entries(FILTERS).flatMap(([key, options]) => (Object.hasOwn(options, req.query[key]) ? [options[req.query[key]]] : []));
  // Every word must appear somewhere, in any order.
  for (const word of q.split(/\s+/).filter(Boolean)) and.push({ OR: ['name', 'barcode', 'sku', 'category'].map((field) => ({ [field]: { contains: word, mode: 'insensitive' } })) });
  const where = and.length ? { AND: and } : undefined;
  // The total lets a screen page through more rows than one response holds.
  res.set('X-Total-Count', String(await prisma.product.count({ where })));
  const products = await prisma.product.findMany({
    where,
    orderBy: { name: 'asc' },
    take: Math.min(Number(req.query.limit) || 2000, 5000),
    skip: Math.max(Number(req.query.offset) || 0, 0),
  });
  res.json(products.map((p) => productFor(req.user, p)));
});

// GET /api/products/low-stock — dashboard widget
router.get('/low-stock', async (req, res) => {
  const settings = await getSettings();
  const threshold = settings?.lowStockAlert ?? 5;
  const products = await prisma.product.findMany({
    where: { onSale: true, stock: { lte: threshold } },
    orderBy: { stock: 'asc' },
  });
  res.json({ threshold, products: products.map((p) => productFor(req.user, p)) });
});

// GET /api/products/lookup?q=<name or barcode> — suggestions from free online
// product databases (Open Food/Beauty/Products Facts). Read-only: the user
// reviews a suggestion in the product form before anything is saved.
// `inCatalog` marks barcodes this shop already stocks.
const lookupLimiter = require('express-rate-limit')({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });
const { getSettings } = require('../lib/settings');
const { httpError } = require('../lib/http');
const { productFor } = require('../lib/serialize');
router.get('/lookup', requirePerm('inventory'), lookupLimiter, async (req, res) => {
  try {
    const out = await lookupProducts(req.query.q);
    const existing = await prisma.product.findMany({
      where: { barcode: { in: out.results.map((r) => r.barcode) } },
      select: { barcode: true },
    });
    const have = new Set(existing.map((p) => p.barcode));
    res.json({ ...out, results: out.results.map((r) => ({ ...r, inCatalog: have.has(r.barcode) })) });
  } catch (err) {
    if (!err.status) console.error('product lookup failed', err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Product lookup failed' });
  }
});

router.get('/image/:name', serveImage);

// GET /api/products/barcode/:barcode — scanner lookup
router.get('/barcode/:barcode', async (req, res) => {
  const product = await prisma.product.findUnique({ where: { barcode: req.params.barcode } });
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(productFor(req.user, product));
});

// ---- Bulk import (CSV / XLSX) -------------------------------------------
// GET  /api/products/import/sample.csv        — template with example rows
// POST /api/products/import?format=csv|xlsx&dry_run=1 — raw file as the body.
// dry_run previews every row's outcome without writing; without it the valid
// rows are imported in one all-or-nothing transaction.
router.get('/import/sample.csv', (req, res) => {
  res.type('text/csv; charset=utf-8').set('Content-Disposition', 'attachment; filename="products-sample.csv"').send(sampleCsv());
});
router.get('/import/columns', (req, res) => res.json(COLUMNS));
router.post('/import', requirePerm('inventory'), express.raw({ type: () => true, limit: '8mb' }), async (req, res) => {
  const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Send the file as the request body' });
  try {
    const dryRun = ['1', 'true'].includes(String(req.query.dry_run));
    const report = await importProducts(req.body, format, { dryRun });
    if (!dryRun) {
      const { total, committed, errors, duplicates } = report;
      await audit(prisma, req, 'PRODUCTS_IMPORTED', 'Product', 'bulk', { after: { total, committed, errors, duplicates } });
    }
    res.json(report);
  } catch (err) {
    if (!err.status) console.error('bulk import failed', err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Import failed — nothing was imported' });
  }
});

// A price sheet to fill in: every product with its current price (blank when
// it has none). Upload it again through POST /prices.
router.get('/prices/sheet.csv', requirePerm('inventory'), async (req, res) => {
  const products = await prisma.product.findMany({ where: { onSale: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }] });
  // A leading =, +, - or @ would run as a formula when Excel opens the file.
  const cell = (v) => {
    const s = String(v ?? '').replace(/^(?=[=+\-@])/, "'");
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [['product_id', 'sku', 'name', 'unit', 'selling_price'].join(',')];
  for (const p of products) lines.push([p.id, p.sku, p.name, p.unit, p.sellingPrice || ''].map(cell).join(','));
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="price-sheet.csv"');
  res.send('\uFEFF' + lines.join('\r\n') + '\r\n');
});

router.post('/prices', requirePerm('inventory'), express.raw({ type: () => true, limit: '8mb' }), async (req, res) => {
  const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Send the file as the request body' });
  try {
    const dryRun = ['1', 'true'].includes(String(req.query.dry_run));
    const report = await importPrices(req.body, format, { dryRun });
    if (!dryRun) {
      const { total, committed, errors } = report;
      await audit(prisma, req, 'PRICES_IMPORTED', 'Product', 'bulk', { after: { total, committed, errors } });
    }
    res.json(report);
  } catch (err) {
    if (!err.status) console.error('price import failed', err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Import failed — no price was changed' });
  }
});

// POST /api/products/:id/price — the counter's way to price an unpriced item.
// Any signed-in seller may do it, but only while the price is still zero;
// changing an existing price needs the inventory permission (PUT /:id).
router.post('/:id/price', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({ sellingPrice: z.number().positive().max(1e9) }).safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) return res.status(400).json({ error: 'Enter a price above zero' });
  const sellingPrice = Math.round(parsed.data.sellingPrice * 100) / 100;
  if (!sellingPrice) return res.status(400).json({ error: 'Enter a price above zero' });

  const product = await prisma.$transaction(async (tx) => {
    const { count } = await tx.product.updateMany({ where: { id, sellingPrice: 0 }, data: { sellingPrice } });
    if (!count) return null;
    await audit(tx, req, 'PRICE_CHANGED', 'Product', id, { before: { sellingPrice: 0 }, after: { sellingPrice }, reason: 'priced at the counter' });
    return tx.product.findUnique({ where: { id } });
  });
  if (!product) return res.status(409).json({ error: 'This product already has a price — reload it' });
  res.json(product);
});

// GET /api/products/scan/:code — one lookup for whatever a scanner reads:
// a barcode or a SKU. (IMEI / serial numbers are only ever entered
// at the moment of sale — they are not looked up here.)
router.get('/scan/:code', async (req, res) => {
  const code = String(req.params.code).trim();
  if (!code || code.length > 64) return res.status(400).json({ error: 'Invalid code' });
  let product = await prisma.product.findUnique({ where: { barcode: code } });
  if (!product) product = await prisma.product.findUnique({ where: { sku: code } });
  if (product) return res.json({ type: 'product', product: productFor(req.user, product) });

  res.status(404).json({ error: 'Nothing matches that code' });
});

router.post('/', requirePerm('inventory'), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
  }
  const existing = await prisma.product.findUnique({ where: { barcode: parsed.data.barcode } });
  if (existing) return res.status(409).json({ error: 'Barcode already exists', product: existing });
  if (parsed.data.sku) {
    const existingSku = await prisma.product.findUnique({ where: { sku: parsed.data.sku } });
    if (existingSku) return res.status(409).json({ error: 'SKU already linked to another product', product: existingSku });
  }

  let data;
  try {
    data = await applyImage(normalizeDiscount(parsed.data));
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
  const product = await prisma.product.create({ data });
  res.status(201).json(product);
});

router.put('/:id', requirePerm('inventory'), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product id' });

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
  }
  let data;
  try {
    data = await applyImage(normalizeDiscount(parsed.data));
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
  if (data.barcode) {
    const other = await prisma.product.findUnique({ where: { barcode: data.barcode } });
    if (other && other.id !== id) return res.status(409).json({ error: 'Barcode already exists', product: productFor(req.user, other) });
  }
  try {
    const product = await prisma.$transaction(async (tx) => {
      const before = await tx.product.findUnique({ where: { id } });
      const row = await tx.product.update({ where: { id }, data });
      const price = changes(before, row, ['purchasePrice', 'sellingPrice', 'discountType', 'discountValue']);
      if (price) await audit(tx, req, 'PRICE_CHANGED', 'Product', id, price);
      const stock = changes(before, row, ['stock']);
      if (stock) await audit(tx, req, 'STOCK_ADJUSTED', 'Product', id, stock);
      const barcode = changes(before, row, ['barcode']);
      if (barcode) await audit(tx, req, 'BARCODE_CHANGED', 'Product', id, barcode);
      return row;
    });
    res.json(product);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'SKU already linked to another product' });
    }
    res.status(404).json({ error: 'Product not found' });
  }
});

router.delete('/:id', requirePerm('inventory'), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product id' });
  try {
    await prisma.$transaction(async (tx) => {
      const { barcode, sku, name, stock, sellingPrice } = await tx.product.delete({ where: { id } });
      await audit(tx, req, 'PRODUCT_DELETED', 'Product', id, { before: { barcode, sku, name, stock, sellingPrice } });
    });
    res.status(204).end();
  } catch (err) {
    if (err.code === 'P2003') {
      return res
        .status(409)
        .json({ error: 'This product appears on past invoices and cannot be deleted. Set its stock to 0 instead.' });
    }
    res.status(404).json({ error: 'Product not found' });
  }
});

module.exports = router;
