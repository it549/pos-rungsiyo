// S1.3 foundation tables: the rules the database itself must enforce.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
const { startServer } = require('./helpers');

test('foundation tables: seeds, constraints and an append-only audit log', async (t) => {
  const srv = await startServer();
  const db = new Client({ connectionString: srv.dbUrl });
  await db.connect();
  t.after(async () => {
    await db.end();
    await srv.stop();
  });
  const col = async (sql) => (await db.query(sql)).rows.map((r) => Object.values(r)[0]);

  await t.test('seeds only the values the app already uses', async () => {
    assert.deepEqual(await col('SELECT code FROM roles ORDER BY code'), ['admin', 'cashier']);
    assert.deepEqual(await col('SELECT code FROM permissions ORDER BY code'), ['customers', 'discount', 'inventory', 'purchasing', 'reports', 'returns']);
    assert.deepEqual(await col('SELECT code FROM payment_methods ORDER BY sort_order'), ['CASH', 'CARD']);
  });

  await t.test('audit rows can be added but never changed or removed', async () => {
    await db.query("INSERT INTO audit_logs (actor_name, action, entity_type, entity_id) VALUES ('tester', 'TEST', 'Invoice', '1')");
    for (const sql of ["UPDATE audit_logs SET action = 'X'", 'DELETE FROM audit_logs', 'TRUNCATE audit_logs']) {
      await assert.rejects(db.query(sql), /append-only/, sql);
    }
    assert.deepEqual(await col('SELECT action FROM audit_logs'), ['TEST']);
  });

  await t.test('rejects duplicates and out-of-range values', async () => {
    const idem = "INSERT INTO idempotency_records (scope, key, request_hash, expires_at) VALUES ('s', 'k', 'h', now())";
    await db.query(idem);
    await assert.rejects(db.query(idem), { code: '23505' });
    const bad = [
      "UPDATE idempotency_records SET state = 'MAYBE'",
      "INSERT INTO document_sequences (name, next_value) VALUES ('x', 0)",
      "INSERT INTO sync_runs (resource, mode, status) VALUES ('products', 'PARTIAL', 'OK')",
      "INSERT INTO warehouse_integration_logs (request_id, operation, endpoint, http_method, outcome) VALUES ('r', 'RESERVE', '/x', 'POST', 'FINE')",
    ];
    for (const sql of bad) await assert.rejects(db.query(sql), { code: '23514' }, sql);
  });
});
