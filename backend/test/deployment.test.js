const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client } = require('./helpers');

// The client address comes from X-Forwarded-For, which a caller can set. Limits
// that must hold regardless (password guessing, signed webhooks) cannot depend on it.
test('login attempts are limited per account even when every request claims a different address', async () => {
  const srv = await startServer(0);
  try {
    const pub = client(srv.base);
    let last;
    for (let i = 0; i < 12; i++) {
      last = await pub.post('/api/auth/login', { email: 'victim@example.com', password: 'wrong-password' }, { 'x-forwarded-for': `203.0.113.${i + 1}` });
    }
    assert.equal(last.status, 429);
  } finally {
    srv.stop();
  }
});

