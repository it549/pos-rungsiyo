// Paused products: kept and restockable, filtered out of selling.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client } = require('./helpers');
const { isPausedName } = require('../src/lib/pausedName');

test('a leading xxx marks a paused product', () => {
  assert.equal(isPausedName('xxxBelt M'), true);
  assert.equal(isPausedName(' XXX Belt'), true);
  assert.equal(isPausedName('Belt XXXL'), false);
});

test('paused products can be filtered, restocked and are not sold', async (t) => {
  const srv = await startServer();
  t.after(() => srv.stop());
  const boss = client(srv.base);
  assert.equal((await boss.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password: 'status-test-password' })).status, 201);
  assert.equal((await boss.post('/api/settings', { shopName: 'Shop', address1: 'Address', currencyCode: 'THB' })).status, 201);

  const file = 'name,barcode,selling_price,stock\r\nLive,L1,10,5\r\nxxxResting,R1,0,0\r\n';
  assert.equal((await boss.raw('/api/products/import?format=csv', file, 'text/csv')).data.committed, 2);
  const names = async (query) => (await boss.get(`/api/products?${query}`)).data.map((p) => p.name);
  assert.deepEqual(await names(''), ['Live', 'xxxResting']);
  assert.deepEqual(await names('status=on'), ['Live']);
  assert.deepEqual(await names('status=off&stock=out&priced=no&q=rest'), ['xxxResting']);
  assert.deepEqual(await names('status=off&priced=yes'), []);
  assert.deepEqual(await names('status=nonsense'), ['Live', 'xxxResting']);

  const [resting] = (await boss.get('/api/products?status=off')).data;
  assert.equal((await boss.put(`/api/products/${resting.id}`, { stock: 3, sellingPrice: 20 })).data.onSale, false);
  const sell = () => boss.post('/api/invoices', { items: [{ productId: resting.id, quantity: 1 }], amountPaid: 20 });
  assert.equal((await sell()).status, 409);
  assert.equal((await boss.put(`/api/products/${resting.id}`, { onSale: true })).status, 200);
  assert.equal((await sell()).status, 201);
});
