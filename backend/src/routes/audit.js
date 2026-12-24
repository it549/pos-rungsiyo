// Read-only view of audit_logs for administrators. There is deliberately no
// write or delete endpoint.
const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireAdmin);

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const querySchema = z.object({
  action: z.string().max(60).optional(),
  actor: z.string().trim().max(200).optional(),
  from: day.optional(),
  to: day.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

// The dates picked on screen are Thai calendar days, both ends included.
const startOf = (d) => new Date(`${d}T00:00:00+07:00`);
const endOf = (d) => new Date(startOf(d).getTime() + 24 * 60 * 60 * 1000);

// A readable name for each row's subject, so the screen doesn't show bare ids.
// Deleted records simply have none.
const NAMED = {
  Product: ['product', 'name'],
  User: ['user', 'name'],
  Customer: ['customer', 'name'],
  Invoice: ['invoice', 'invoiceNumber'],
  PurchaseOrder: ['purchaseOrder', 'number'],
};
async function subjectNames(rows) {
  const names = new Map();
  for (const [type, [model, field]] of Object.entries(NAMED)) {
    const ids = [...new Set(rows.filter((r) => r.entityType === type).map((r) => Number(r.entityId)).filter(Number.isInteger))];
    if (!ids.length) continue;
    const found = await prisma[model].findMany({ where: { id: { in: ids } }, select: { id: true, [field]: true } });
    for (const row of found) names.set(`${type}:${row.id}`, row[field]);
  }
  return names;
}

router.get('/', async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
  const { action, actor, from, to, limit, offset } = parsed.data;

  const where = {
    ...(action ? { action } : {}),
    ...(actor ? { actorName: { contains: actor, mode: 'insensitive' } } : {}),
    ...(from || to ? { occurredAt: { ...(from ? { gte: startOf(from) } : {}), ...(to ? { lt: endOf(to) } : {}) } } : {}),
  };
  res.set('X-Total-Count', String(await prisma.auditLog.count({ where })));
  const rows = await prisma.auditLog.findMany({ where, orderBy: { id: 'desc' }, take: limit, skip: offset });
  const names = await subjectNames(rows);
  // The id is a bigint, which JSON cannot carry.
  res.json(rows.map((r) => ({ ...r, id: String(r.id), entityName: names.get(`${r.entityType}:${r.entityId}`) ?? null })));
});

module.exports = router;
