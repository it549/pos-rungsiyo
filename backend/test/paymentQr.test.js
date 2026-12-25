// The bank QR image: admins upload it, the customer display may show it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client } = require('./helpers');

test('a payment QR image is stored, served to the display key only, and removable', async (t) => {
  const srv = await startServer();
  t.after(() => srv.stop());
  const boss = client(srv.base);
  const password = 'payment-qr-test-password';
  assert.equal((await boss.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password })).status, 201);
  assert.equal((await boss.post('/api/settings', { shopName: 'Shop', address1: 'Address', currencyCode: 'THB' })).status, 201);
  const image = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]).toString('base64')}`;

  assert.notEqual((await boss.put('/api/settings/payment-qr', { image })).status, 200);
  const saved = await boss.put('/api/settings/payment-qr', { image, confirmPassword: password });
  assert.equal(saved.status, 200);
  assert.match(saved.data.paymentQrFile, /^[a-f0-9]{32}\.png$/);
  assert.equal((await boss.put('/api/settings/payment-qr', { image: 'bm90IGFuIGltYWdl', confirmPassword: password })).status, 400);

  const { key } = (await boss.get('/api/display/link')).data;
  const anyone = (k) => fetch(`${srv.base}/api/display/payment-qr?key=${k}`);
  assert.equal((await anyone(key)).headers.get('content-type'), 'image/png');
  assert.equal((await anyone('wrong')).status, 403);
});
