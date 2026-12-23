// Spins up the real backend against a throwaway PostgreSQL database for API tests.
// Needs TEST_DATABASE_ADMIN_URL: a postgresql:// URL for a role that may CREATE/DROP
// DATABASE (for example the S1.1 container). Each server gets its own database.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { randomBytes } = require('crypto');
const { Client } = require('pg');

// Test files run in parallel, so fixed ports collide; the port argument is only a hint.
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = require('net').createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function startServer(_portHint, extraEnv = {}) {
  const port = await freePort();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nodedr-test-'));
  const adminUrl = process.env.TEST_DATABASE_ADMIN_URL;
  if (!adminUrl) throw new Error('TEST_DATABASE_ADMIN_URL is required to run API tests against PostgreSQL');
  const dbName = `pos_test_${randomBytes(6).toString('hex')}`;
  const withAdmin = async (fn) => {
    const c = new Client({ connectionString: adminUrl });
    await c.connect();
    try { return await fn(c); } finally { await c.end(); }
  };
  await withAdmin((c) => c.query(`CREATE DATABASE "${dbName}"`));
  const dbUrl = new URL(adminUrl);
  dbUrl.pathname = `/${dbName}`;
  const env = { ...process.env, DATABASE_URL: dbUrl.toString(), PORT: String(port), JWT_SECRET: 'test-secret-test-secret-test-secret', NODE_ENV: 'test', ...extraEnv };
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env, cwd: path.join(__dirname, '..'), stdio: 'pipe' });
  const child = spawn(process.execPath, ['src/server.js'], { env, cwd: path.join(__dirname, '..'), stdio: 'pipe' });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  return {
    base,
    dbName,
    dbUrl: dbUrl.toString(),
    log: () => log,
    stop: async () => {
      child.kill();
      fs.rmSync(dir, { recursive: true, force: true });
      await withAdmin((c) => c.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`)).catch(() => {});
    },
  };
}

// Minimal cookie-jar client.
function client(base) {
  let cookie = '';
  async function call(method, url, body, headers = {}) {
    const res = await fetch(base + url, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie?.() || [];
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  }
  // Raw body upload (files, signed webhooks) — keeps the cookie jar.
  async function raw(url, body, contentType, headers = {}) {
    const res = await fetch(base + url, { method: 'POST', headers: { 'content-type': contentType, ...(cookie ? { cookie } : {}), ...headers }, body });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  }
  return { cookie: () => cookie, raw, get: (u, h) => call('GET', u, undefined, h), post: (u, b, h) => call('POST', u, b, h), put: (u, b, h) => call('PUT', u, b, h), patch: (u, b, h) => call('PATCH', u, b, h), del: (u, b, h) => call('DELETE', u, b, h) };
}

module.exports = { startServer, client };
