const test = require('node:test');
const assert = require('node:assert/strict');
const doc = require('../src/lib/docLabels');

test('docLabels: Thai wording for the stored walk-in name, payment methods and Buddhist-era dates', () => {
  assert.equal(doc.customerName('Walk-in Customer'), 'ลูกค้าทั่วไป');
  assert.equal(doc.customerName('สมชาย'), 'สมชาย');
  assert.equal(doc.payment('CASH'), 'เงินสด');
  assert.equal(doc.payment('OTHER'), 'OTHER');
  // 18:00 UTC is already the next day in Thailand.
  assert.match(doc.date('2026-12-23T18:00:00Z'), /24.*2569/);
});
