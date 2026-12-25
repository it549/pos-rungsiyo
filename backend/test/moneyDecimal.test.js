// Money columns are exact NUMERIC: repeated additions must not drift, and the
// API must still answer with plain numbers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Prisma } = require('@prisma/client');
const { toPlainNumbers } = require('../src/lib/plainNumbers');

test('Decimal results become numbers, everything else is left alone', () => {
  const when = new Date();
  const out = toPlainNumbers({ a: new Prisma.Decimal('0.30'), rows: [{ b: new Prisma.Decimal('146.00') }], when, n: null, big: 5n });
  assert.deepEqual(out, { a: 0.3, rows: [{ b: 146 }], when, n: null, big: 5n });
});

test('amounts added up in the database stay exact', async (t) => {
  const { startServer, client } = require('./helpers');
  const srv = await startServer();
  t.after(() => srv.stop());
  const PASSWORD = 'decimal-test-password';
  const boss = client(srv.base);
  assert.equal((await boss.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password: PASSWORD })).status, 201);
  assert.equal((await boss.post('/api/settings', { shopName: 'Shop', address1: 'Address', currencyCode: 'THB' })).status, 201);

  // 0.1 + 0.2 is 0.30000000000000004 in floating point.
  for (const [barcode, price] of [['A', 0.1], ['B', 0.2]]) {
    const made = await boss.post('/api/products', { barcode, name: barcode, purchasePrice: 0, sellingPrice: price, stock: 5 });
    assert.equal(made.status, 201, JSON.stringify(made.data));
    assert.equal(made.data.sellingPrice, price);
    const sale = await boss.post('/api/invoices', { items: [{ productId: made.data.id, quantity: 1 }], amountPaid: 0, customerPhone: '0800000000', customerName: 'C' });
    assert.equal(sale.status, 201, JSON.stringify(sale.data));
  }
  const list = await boss.get('/api/customers');
  const customers = list.data.customers || list.data.items || list.data;
  assert.equal(customers[0].totalDue, 0.3);
  assert.equal(customers[0].totalSpent, 0.3);
});
