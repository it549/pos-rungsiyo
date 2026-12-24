// Writes audit_logs rows (who did what). Pass the transaction client as `db`
// when the action moves money or stock, so the two commit or fail together.
// Never put passwords or tokens into before/after.

// `req` supplies the signed-in user and address; `actorName` covers the cases
// with no session, such as a failed login.
function audit(db, req, action, entityType, entityId, { before, after, reason, actorName } = {}) {
  return db.auditLog.create({
    data: {
      actorUserId: req.user?.id ?? null,
      actorName: actorName ?? req.user?.name ?? 'unknown',
      ip: req.ip ?? null,
      action,
      entityType,
      entityId: String(entityId),
      reason: reason || null,
      ...(before ? { before } : {}),
      ...(after ? { after } : {}),
    },
  });
}

// The watched keys whose value really changed, as { before, after }, or null.
function changes(before, after, keys) {
  const changed = keys.filter((k) => after[k] !== undefined && before[k] !== after[k]);
  if (!changed.length) return null;
  const pick = (row) => Object.fromEntries(changed.map((k) => [k, row[k] ?? null]));
  return { before: pick(before), after: pick(after) };
}

module.exports = { audit, changes };
