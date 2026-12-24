// Sensitive actions leave an audit_logs row, and no row ever holds a password.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
const { startServer, client } = require('./helpers');

const PASSWORD = 'audit-test-password';

test('audit log records who did what', async (t) => {
  const srv = await startServer();
  const db = new Client({ connectionString: srv.dbUrl });
  await db.connect();
  t.after(async () => {
    await db.end();
    await srv.stop();
  });

  const api = client(srv.base);
  const confirm = { confirmPassword: PASSWORD };
  const rows = async (action) => (await db.query('SELECT * FROM audit_logs WHERE action = $1 ORDER BY id', [action])).rows;

  assert.equal((await api.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password: PASSWORD })).status, 201);
  assert.equal((await api.post('/api/settings', { shopName: 'Shop', address1: 'Address', currencyCode: 'THB' })).status, 201);

  await t.test('failed sign-in', async () => {
    assert.equal((await client(srv.base).post('/api/auth/login', { email: 'boss@example.test', password: 'wrong-password' })).status, 401);
    const [row] = await rows('LOGIN_FAILED');
    assert.equal(row.actor_name, 'boss@example.test');
  });

  await t.test('staff accounts', async () => {
    const made = await api.post('/api/auth/users', { name: 'Cashier', email: 'c@example.test', password: PASSWORD, ...confirm });
    assert.equal(made.status, 201);
    assert.equal((await api.put(`/api/auth/users/${made.data.id}`, { permissions: ['returns'], ...confirm })).status, 200);
    assert.equal((await rows('USER_CREATED'))[0].actor_name, 'Boss');
    const [row] = await rows('USER_UPDATED');
    assert.deepEqual(row.after, { permissions: 'returns' });
  });

  await t.test('price, stock, discount and return', async () => {
    const p = await api.post('/api/products', { barcode: 'A1', name: 'Item', purchasePrice: 5, sellingPrice: 10, stock: 10 });
    assert.equal(p.status, 201);
    assert.equal((await api.put(`/api/products/${p.data.id}`, { sellingPrice: 12 })).status, 200);
    assert.equal((await api.put(`/api/products/${p.data.id}`, { stock: 20 })).status, 200);
    // An edit that changes nothing watched adds no row.
    assert.equal((await api.put(`/api/products/${p.data.id}`, { name: 'Item 2' })).status, 200);
    assert.equal((await rows('PRICE_CHANGED')).length, 1);
    assert.deepEqual((await rows('STOCK_ADJUSTED')).map((r) => r.after), [{ stock: 20 }]);

    const sale = await api.post('/api/invoices', { items: [{ productId: p.data.id, quantity: 2 }], discountType: 'amount', discountValue: 1, amountPaid: 100 });
    assert.equal(sale.status, 201, JSON.stringify(sale.data));
    const [discount] = await rows('DISCOUNT_APPLIED');
    assert.equal(discount.actor_name, 'Boss');
    assert.equal(discount.after.discountAmount, 1);

    const invoice = sale.data.invoice || sale.data;
    const back = await api.post('/api/returns', { invoiceId: invoice.id, items: [{ invoiceItemId: invoice.items[0].id, quantity: 1 }], ...confirm });
    assert.equal(back.status, 201, JSON.stringify(back.data));
    assert.equal((await rows('RETURN_PROCESSED')).length, 1);
  });

  await t.test('settings', async () => {
    assert.equal((await api.put('/api/settings', { shopName: 'Shop 2', ...confirm })).status, 200);
    const [row] = await rows('SETTINGS_CHANGED');
    assert.equal(row.after.shopName, 'Shop 2');
  });

  await t.test('no password or hash is ever stored', async () => {
    const all = JSON.stringify((await db.query('SELECT actor_name, before, after, reason FROM audit_logs')).rows);
    assert.ok(!all.includes(PASSWORD) && !all.includes('wrong-password') && !all.includes('$2'), all);
  });
});
