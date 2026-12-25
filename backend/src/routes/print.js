const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth } = require('../middleware/auth');
const { buildReceiptHtml } = require('../lib/receipt');
const { buildReceiptPdf } = require('../lib/pdf');
const { buildInvoicePdf } = require('../lib/pdfInvoice');
const { buildZpl, buildEpl } = require('../lib/labels');


const { getSettings } = require('../lib/settings');
const { buildReceiptPreview } = require('../lib/receiptPreview');
const router = express.Router();
router.use(requireAuth);

// GET /api/print/label/:productId?language=zpl|epl&copies=&size=50x30 — the
// raw label program, to download or send to a label printer yourself.
router.get('/label/:productId', async (req, res) => {
  const id = Number(req.params.productId);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product id' });
  const [product, shop] = await Promise.all([prisma.product.findUnique({ where: { id } }), getSettings()]);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const epl = req.query.language === 'epl';
  const opts = { product, symbol: shop?.currencySymbol || '', copies: Number(req.query.copies) || 1, size: String(req.query.size || '') };
  res.type('text/plain; charset=utf-8').set('Content-Disposition', `attachment; filename="label-${product.barcode}.${epl ? 'epl' : 'zpl'}"`).send(epl ? buildEpl(opts) : buildZpl(opts));
});

async function loadInvoiceAndShop(id) {
  const [invoice, shop] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      include: { items: { include: { serials: { select: { serial: true, warrantyEndsAt: true } } } } },
    }),
    getSettings(),
  ]);
  return { invoice, shop };
}

// POST /api/print/preview — the sample receipt on the settings page. Takes the
// header and footer as typed, before they are saved.
router.post('/preview', async (req, res) => {
  const shop = await getSettings();
  if (!shop) return res.status(400).json({ error: 'Shop settings not configured' });
  const typed = {};
  for (const key of ['receiptHeader', 'receiptFooter']) {
    if (typeof req.body?.[key] === 'string') typed[key] = req.body[key].slice(0, 1000);
  }
  res.json({ html: buildReceiptPreview({ ...shop, ...typed }) });
});

// QZ Tray (the print agent on the till) prints without asking only when each
// request is signed by the certificate it was told to trust. The certificate
// and key live outside the repository; see docs/QZ_TRAY.md.
const readIfSet = (file) => (file ? fs.promises.readFile(file, 'utf8') : null);

router.get('/qz/certificate', async (req, res) => {
  try {
    res.type('text/plain').send((await readIfSet(process.env.QZ_CERT_PATH)) || '');
  } catch (err) {
    console.error('QZ certificate unreadable:', err.message);
    res.status(500).json({ error: 'Could not read the printing certificate' });
  }
});

router.post('/qz/sign', async (req, res) => {
  const request = req.body?.request;
  if (typeof request !== 'string' || !request || request.length > 10000) return res.status(400).json({ error: 'Invalid input' });
  try {
    const key = await readIfSet(process.env.QZ_KEY_PATH);
    res.type('text/plain').send(key ? crypto.sign('sha512', Buffer.from(request), key).toString('base64') : '');
  } catch (err) {
    console.error('QZ signing failed:', err.message);
    res.status(500).json({ error: 'Could not sign the print request' });
  }
});

// GET /api/print/:invoiceId/receipt — a standalone, self-printing HTML page.
// Loaded into a hidden iframe on the same page (see frontend/lib/print.ts),
// it triggers window.print() so the browser's own print dialog handles
// printer selection (thermal, laser, "Save as PDF", whatever the OS/CUPS
// has configured) — we never talk to a USB device directly, and the
// cashier's screen never navigates away.
router.get('/:invoiceId/receipt', async (req, res) => {
  const id = Number(req.params.invoiceId);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid invoice id' });

  const { invoice, shop } = await loadInvoiceAndShop(id);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
  if (!shop) return res.status(400).json({ error: 'Shop settings not configured' });

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(buildReceiptHtml({ shop, invoice }));
});

// GET /api/print/:invoiceId/pdf — downloads the receipt as a PDF file.
router.get('/:invoiceId/pdf', async (req, res) => {
  const id = Number(req.params.invoiceId);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid invoice id' });

  const { invoice, shop } = await loadInvoiceAndShop(id);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
  if (!shop) return res.status(400).json({ error: 'Shop settings not configured' });

  try {
    // ?layout=a4 | receipt — defaults to the shop's chosen invoice layout.
    const layout = req.query.layout === 'a4' || req.query.layout === 'receipt' ? req.query.layout : shop.invoiceLayout;
    const pdf = layout === 'a4' ? await buildInvoicePdf({ shop, invoice }) : await buildReceiptPdf({ shop, invoice });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    res.send(pdf);
  } catch (err) {
    console.error('PDF generation failed:', err);
    res.status(500).json({ error: 'Could not generate PDF' });
  }
});

module.exports = router;
