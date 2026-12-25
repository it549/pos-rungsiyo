// Renders a receipt as a PDF buffer with pdfkit — a pure-JS PDF generator
// (no native bindings, no shell-out), so this ships with zero extra CVEs.
// Used for the "Download PDF" button; the same data also feeds the printable
// HTML view (see receipt.js) that drives the browser print dialog.
const PDFDocument = require('pdfkit');
const { usePdfFonts, FONT, FONT_BOLD } = require('./pdfFonts');
const { readSignature } = require('./signatures');

const doc_ = require('./docLabels');
const { formatMoney } = require('./format');
const { receiptLogo } = require('./logo');
// A drawn horizontal rule spanning the content width. Earlier this used
// repeated '-'/'=' characters via doc.text(), but at this page width that
// wraps onto multiple lines instead of drawing a single separator.
function rule(doc, { dashed = false } = {}) {
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const y = doc.y + 2;
  doc.save();
  if (dashed) doc.dash(2, { space: 2 });
  doc.lineWidth(dashed ? 0.75 : 1.25).moveTo(left, y).lineTo(right, y).stroke('#000');
  doc.restore();
  doc.y = y + 6;
}

// A fixed page height wastes thermal paper (continuous-roll printers cut at the
// page boundary), and text heights depend on the font and the language. So the
// receipt is laid out once on a very tall page to measure it, then again on a
// page of exactly that height.
async function buildReceiptPdf({ shop, invoice }) {
  const { endY } = await renderReceipt({ shop, invoice }, 14000);
  const { pdf } = await renderReceipt({ shop, invoice }, Math.max(300, Math.ceil(endY) + 32));
  return pdf;
}

function renderReceipt({ shop, invoice }, height) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [227, height], margin: 16 }); // ~80mm wide, height fit to this receipt
    usePdfFonts(doc);
    const chunks = [];
    let endY = 0;
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve({ pdf: Buffer.concat(chunks), endY }));
    doc.on('error', reject);

    const sym = shop.currencySymbol || '฿';
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    const logoSize = 48;
    doc.image(receiptLogo, doc.page.margins.left + (width - logoSize) / 2, doc.y, { width: logoSize });
    doc.x = doc.page.margins.left;
    doc.y = doc.page.margins.top + logoSize + 6;

    doc.font(FONT_BOLD).fontSize(13).text(shop.shopName, { align: 'center' });
    doc.font(FONT).fontSize(8);
    if (shop.legalName) doc.text(shop.legalName, { align: 'center' });
    const addr = [shop.address1, shop.address2].filter(Boolean).join(', ');
    if (addr) doc.text(addr, { align: 'center' });
    const cityState = [shop.city, shop.state].filter(Boolean).join(', ');
    if (cityState) doc.text(cityState, { align: 'center' });
    if (shop.phone) doc.text(`โทร. ${shop.phone}`, { align: 'center' });
    if (shop.gstEnabled && shop.gstNumber) doc.text(`เลขประจำตัวผู้เสียภาษี ${shop.gstNumber}`, { align: 'center' });

    doc.moveDown(0.5);
    rule(doc, { dashed: true });
    doc.text(doc_.dateTime(invoice.createdAt || Date.now()));
    doc.text(`เลขที่: ${invoice.invoiceNumber}`);
    doc.text(`ลูกค้า: ${doc_.customerName(invoice.customerName)}${invoice.customerPhone ? ` · ${invoice.customerPhone}` : ''}`);
    if (invoice.customerAddress) doc.text(invoice.customerAddress);
    if (invoice.customerGstin) doc.text(doc_.taxIdLine(invoice));
    rule(doc, { dashed: true });

    const colName = width * 0.28;
    const colQty = width * 0.22; // wide enough for "<qty> <unit>", e.g. "3 KGS"
    const colRate = width * 0.25;
    const colAmt = width * 0.25;
    // Right-aligned columns sit flush against each other's shared boundary,
    // so a value that nearly fills its column touches the next one with no
    // gap — shave a few points off each non-final right-aligned column's
    // text-box width (not its position) to leave visible breathing room.
    const GAP = 4;
    let y = doc.y;
    doc.font(FONT_BOLD).fontSize(7.5);
    doc.text('รายการ', doc.page.margins.left, y, { width: colName });
    doc.text('จำนวน', doc.page.margins.left + colName, y, { width: colQty - GAP, align: 'right' });
    doc.text('ราคา', doc.page.margins.left + colName + colQty, y, { width: colRate - GAP, align: 'right' });
    doc.text('รวม', doc.page.margins.left + colName + colQty + colRate, y, { width: colAmt, align: 'right' });
    doc.moveDown(0.3);
    doc.font(FONT).fontSize(8);
    rule(doc, { dashed: true });

    for (const it of invoice.items) {
      y = doc.y;
      const base = it.price * it.quantity;
      doc.text(it.name, doc.page.margins.left, y, { width: colName });
      const rowHeight = doc.heightOfString(it.name, { width: colName });
      doc.text(it.unit ? `${it.quantity} ${it.unit}` : String(it.quantity), doc.page.margins.left + colName, y, {
        width: colQty - GAP,
        align: 'right',
      });
      doc.text(formatMoney(sym, it.price), doc.page.margins.left + colName + colQty, y, { width: colRate - GAP, align: 'right' });
      doc.text(formatMoney(sym, base), doc.page.margins.left + colName + colQty + colRate, y, { width: colAmt, align: 'right' });
      doc.y = y + Math.max(rowHeight, 11);
      if (shop.gstEnabled && shop.showGst && it.taxRate > 0) {
        doc.fontSize(6.5).fillColor('#666').text(`  VAT ${it.taxRate}%`, doc.page.margins.left, doc.y);
        doc.fontSize(8).fillColor('#000');
      }
      for (const s of it.serials || []) {
        doc.fontSize(6.5).fillColor('#444').text(`  S/N ${s.serial}`, doc.page.margins.left, doc.y);
      }
      doc.fontSize(8).fillColor('#000');
    }

    rule(doc, { dashed: true });

    const totalLine = (label, value, bold = false) => {
      const yy = doc.y;
      doc.font(bold ? FONT_BOLD : FONT).fontSize(bold ? 10 : 8.5);
      doc.text(label, doc.page.margins.left, yy, { width: width * 0.6 });
      doc.text(value, doc.page.margins.left + width * 0.6, yy, { width: width * 0.4, align: 'right' });
      doc.font(FONT).fontSize(8);
    };

    totalLine('รวมเป็นเงิน', formatMoney(sym, invoice.subtotal));
    if (invoice.discountAmount > 0) {
      const label = invoice.discountType === 'percent' ? `ส่วนลด (${invoice.discountValue}%)` : 'ส่วนลด';
      totalLine(label, `- ${formatMoney(sym, invoice.discountAmount)}`);
    }
    if (shop.gstEnabled && invoice.taxAmount > 0) {
      // Prices include VAT, so these split the total; they add nothing.
      for (const [label, value] of doc_.vatLines(invoice)) totalLine(label, formatMoney(sym, value));
    }
    if (invoice.returnValue > 0) totalLine('หักคืนสินค้า', `- ${formatMoney(sym, invoice.returnValue)}`);
    if (invoice.creditApplied > 0) totalLine('ใช้เครดิตร้าน', `- ${formatMoney(sym, invoice.creditApplied)}`);

    const payable = Math.max(0, Math.round((invoice.totalAmount - invoice.returnValue - invoice.creditApplied) * 100) / 100);
    const hasRefund = invoice.refundValue > 0;
    // Same netting story as receipt.js: on a refund-outcome bill, show where
    // an old due went before the final refund line, or the receipt reads as
    // "Returns -500 / REFUND 200" with 300 unaccounted for.
    if (hasRefund && invoice.previousDuePaid > 0) {
      totalLine('ชำระยอดค้างเดิม', `- ${formatMoney(sym, invoice.previousDuePaid)}`);
    }
    rule(doc);
    if (hasRefund) {
      totalLine(`คืนเงิน (${invoice.refundMode === 'CREDIT' ? 'เครดิตร้าน' : 'เงินสด'})`, formatMoney(sym, invoice.refundValue), true);
    } else {
      const grandLabel = invoice.returnValue > 0 || invoice.creditApplied > 0 ? 'ยอดชำระสุทธิ' : 'ยอดรวมทั้งสิ้น';
      totalLine(grandLabel, formatMoney(sym, payable), true);
      rule(doc);
      totalLine(`รับชำระ (${doc_.payment(invoice.paymentMethod)})`, formatMoney(sym, invoice.amountPaid));
      if (invoice.previousDuePaid > 0) {
        totalLine('ชำระยอดค้างเดิม', formatMoney(sym, invoice.previousDuePaid));
        totalLine('รับเงินรวม', formatMoney(sym, invoice.amountPaid + invoice.previousDuePaid), true);
      }
      if (invoice.changeDue > 0) totalLine('เงินทอน', formatMoney(sym, invoice.changeDue));
      if (invoice.dueAmount > 0) totalLine('ค้างชำระ', formatMoney(sym, invoice.dueAmount));
    }

    doc.moveDown(0.5);
    rule(doc, { dashed: true });
    doc.fontSize(8).text(shop.receiptFooter || doc_.FOOTER, doc.page.margins.left, doc.y, { width, align: 'center' });

    const sig = readSignature(shop.signatureFile);
    if (sig) {
      doc.moveDown(0.4);
      try {
        doc.image(sig, doc.page.margins.left + width / 2 - 35, doc.y, { fit: [70, 30] });
        doc.y += 32;
        doc.fontSize(6.5).fillColor('#666').text('ผู้มีอำนาจลงนาม', doc.page.margins.left, doc.y, { width, align: 'center' });
      } catch {
        // unreadable image — skip rather than fail the whole receipt
      }
    }

    endY = doc.y;
    doc.end();
  });
}

module.exports = { buildReceiptPdf };
