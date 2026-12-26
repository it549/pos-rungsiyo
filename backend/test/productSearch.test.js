// Search at the till and in inventory: several words, any order.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client } = require('./helpers');

test('every search word must match', async (t) => {
  const srv = await startServer();
  t.after(() => srv.stop());
  const boss = client(srv.base);
  assert.equal((await boss.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password: 'product-search-test-password' })).status, 201);
  const add = async (barcode, name) => (await boss.post('/api/products', { barcode, name, purchasePrice: 1, sellingPrice: 2, taxRate: 0, stock: 1 })).data;
  const tape = await add('A1', 'Tape thread 12mm');
  await add('A2', 'Tape foil');

  assert.deepEqual((await boss.get('/api/products?q=12mm%20tape')).data.map((p) => p.id), [tape.id]);
});
