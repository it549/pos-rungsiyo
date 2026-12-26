// Attaching a manufacturer barcode to a product already in the catalog.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client } = require('./helpers');

test('a barcode can be replaced but never shared', async (t) => {
  const srv = await startServer();
  t.after(() => srv.stop());
  const boss = client(srv.base);
  assert.equal((await boss.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password: 'barcode-assign-test-password' })).status, 201);
  const add = async (barcode, name) => (await boss.post('/api/products', { barcode, name, purchasePrice: 1, sellingPrice: 2, taxRate: 0, stock: 1 })).data;
  const mask = await add('2000000000001', 'Mask');
  await add('8850000000001', 'Other');

  const taken = await boss.put(`/api/products/${mask.id}`, { barcode: '8850000000001' });
  assert.equal(taken.status, 409);
  assert.equal(taken.data.error, 'Barcode already exists');

  assert.equal((await boss.put(`/api/products/${mask.id}`, { barcode: '8850000000002' })).status, 200);
  assert.equal((await boss.get('/api/products/scan/8850000000002')).data.product.id, mask.id);
  const log = JSON.stringify((await boss.get('/api/audit')).data);
  assert.match(log, /BARCODE_CHANGED/);
});
