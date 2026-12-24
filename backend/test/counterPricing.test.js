// Unpriced goods, the price file, VAT-included totals and print signing.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { startServer, client } = require('./helpers');

const PASSWORD = 'pricing-test-password';
const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
const keyFile = path.join(os.tmpdir(), `qz-test-${process.pid}.pem`);

test('counter pricing, price file, VAT and QZ signing', async (t) => {
  fs.writeFileSync(keyFile, keys.privateKey);
  process.env.QZ_KEY_PATH = keyFile;
  const srv = await startServer();
  t.after(async () => {
    fs.rmSync(keyFile, { force: true });
    await srv.stop();
  });

  const boss = client(srv.base);
  assert.equal((await boss.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password: PASSWORD })).status, 201);
  assert.equal((await boss.post('/api/settings', { shopName: 'Shop', address1: 'Address', currencyCode: 'THB' })).status, 201);
  assert.equal((await boss.put('/api/settings', { gstEnabled: true, defaultTaxRate: 7, confirmPassword: PASSWORD })).status, 200);
  assert.equal((await boss.post('/api/auth/users', { name: 'Seller', email: 's@example.test', password: PASSWORD, confirmPassword: PASSWORD })).status, 201);
  const seller = client(srv.base);
  assert.equal((await seller.post('/api/auth/login', { email: 's@example.test', password: PASSWORD })).status, 200);

  const make = async (barcode, sku) => (await boss.post('/api/products', { barcode, sku, name: barcode, purchasePrice: 0, sellingPrice: 0, stock: 5 })).data;
  const a = await make('A', '042');
  const b = await make('B', 'CE-2');

  await t.test('a seller prices an unpriced item once', async () => {
    const first = await seller.post(`/api/products/${a.id}/price`, { sellingPrice: 146 });
    assert.equal(first.status, 200, JSON.stringify(first.data));
    assert.equal(first.data.sellingPrice, 146);
    assert.equal((await seller.post(`/api/products/${a.id}/price`, { sellingPrice: 1 })).status, 409);
    assert.equal((await seller.post(`/api/products/${b.id}/price`, { sellingPrice: 0 })).status, 400);
    assert.equal((await seller.get('/api/products/prices/sheet.csv')).status, 403);
  });

  await t.test('VAT is taken out of the price, not added', async () => {
    const sale = await seller.post('/api/invoices', { items: [{ productId: a.id, quantity: 1 }], amountPaid: 146, customerGstin: '0105500000000' });
    assert.equal(sale.status, 201, JSON.stringify(sale.data));
    const invoice = sale.data.invoice || sale.data;
    assert.equal(invoice.totalAmount, 146);
    assert.equal(invoice.taxAmount, 9.55);
  });

  await t.test('a price file previews, then updates only priced rows', async () => {
    // "42" is what a spreadsheet leaves of SKU "042"; the product_id rescues it.
    const csv = `product_id,sku,name,selling_price\r\n${a.id},42,A,"1,200.50"\r\n,CE-2,B,\r\n,NOPE,x,5\r\n`;
    const send = (query) => boss.raw(`/api/products/prices?format=csv${query}`, csv, 'text/csv');
    const preview = await send('&dry_run=1');
    assert.equal(preview.status, 200, JSON.stringify(preview.data));
    assert.deepEqual([preview.data.valid, preview.data.skipped, preview.data.errors], [1, 1, 1]);
    assert.equal((await send('')).data.committed, 1);
    assert.equal((await boss.get('/api/products/scan/A')).data.product.sellingPrice, 1200.5);
    assert.equal((await boss.get('/api/products/scan/B')).data.product.sellingPrice, 0);
  });

  await t.test('print requests are signed for QZ Tray', async () => {
    const signed = await seller.post('/api/print/qz/sign', { request: 'hello' });
    assert.equal(signed.status, 200);
    assert.ok(crypto.verify('sha512', Buffer.from('hello'), keys.publicKey, Buffer.from(String(signed.data), 'base64')));
    assert.equal((await client(srv.base).post('/api/print/qz/sign', { request: 'x' })).status, 401);
  });
});
