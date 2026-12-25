const test = require('node:test');
const assert = require('node:assert/strict');
const { buildReceiptPreview } = require('../src/lib/receiptPreview');

test('the sample receipt carries the logo, the typed text and the VAT split', () => {
  const html = buildReceiptPreview({
    shopName: 'ร้านทดสอบ',
    address1: '',
    receiptFooter: '<b>ท้าย</b>',
    gstEnabled: true,
    defaultTaxRate: 7,
    currencySymbol: '฿',
  });
  assert.match(html, /<img class="logo" src="data:image\/png;base64,/);
  assert.match(html, /&lt;b&gt;ท้าย/);
  assert.match(html, /9\.55/);
});
