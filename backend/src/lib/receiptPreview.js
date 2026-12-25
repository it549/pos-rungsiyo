// A made-up bill, so the settings page can show what a receipt will look like
// without ringing up a sale.
const { buildReceiptHtml } = require('./receipt');

function buildReceiptPreview(shop) {
  const rate = shop.gstEnabled ? shop.defaultTaxRate || 0 : 0;
  const total = 146;
  const tax = Math.round(((total * rate) / (100 + rate)) * 100) / 100;
  const invoice = {
    invoiceNumber: 'INV-2026-00000',
    createdAt: new Date(),
    customerName: null,
    paymentMethod: 'CASH',
    items: [
      { name: 'สินค้าตัวอย่าง 1', quantity: 1, unit: 'ชิ้น', price: 100, taxRate: rate },
      { name: 'สินค้าตัวอย่าง 2', quantity: 2, unit: 'ชิ้น', price: 23, taxRate: rate },
    ],
    subtotal: total,
    discountAmount: 0,
    taxAmount: tax,
    totalAmount: total,
    returnValue: 0,
    creditApplied: 0,
    refundValue: 0,
    previousDuePaid: 0,
    amountPaid: 150,
    changeDue: 4,
    dueAmount: 0,
  };
  return buildReceiptHtml({ shop, invoice });
}

module.exports = { buildReceiptPreview };
