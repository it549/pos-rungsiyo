// Reporting queries. Aggregations that don't depend on timezone run in SQL;
// day / hour bucketing is done in JS in the till's local timezone (stored
// timestamps are UTC), over narrow selected columns only.
const prisma = require('./prisma');
const { round2 } = require('./pricing');

const { getSettings } = require('./settings');
const { httpError } = require('./http');
const { csvCell } = require('./format');
const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

// Local-midnight bounds from YYYY-MM-DD strings; `to` is inclusive.
function parseRange(from, to, defaultDays = 30) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const end = to && re.test(to) ? new Date(`${to}T00:00:00`) : new Date(new Date().setHours(0, 0, 0, 0));
  end.setDate(end.getDate() + 1); // exclusive upper bound
  let start;
  if (from && re.test(from)) start = new Date(`${from}T00:00:00`);
  else {
    start = new Date(end);
    start.setDate(start.getDate() - defaultDays);
  }
  if (!(start < end)) throw httpError('"from" must be before "to"', 400);
  if ((end - start) / 86400000 > 800) throw httpError('Range too large (max ~2 years)', 400);
  return { start, end };
}

async function totalsFor(start, end) {
  const [inv] = await prisma.$queryRaw`
    SELECT COUNT(*) AS "bills", COALESCE(SUM("totalAmount"),0) AS "revenue", COALESCE(SUM("taxAmount"),0) AS "tax",
           COALESCE(SUM("returnValue"),0) AS "returns", COALESCE(SUM("discountAmount"),0) AS "discounts"
    FROM "Invoice" WHERE "createdAt" >= ${start} AND "createdAt" < ${end}`;
  const [cost] = await prisma.$queryRaw`
    SELECT COALESCE(SUM(ii."costPrice" * ii."quantity"),0) AS "cost", COALESCE(SUM(ii."total" - ii."taxAmount"),0) AS "net"
    FROM "InvoiceItem" ii JOIN "Invoice" i ON i."id" = ii."invoiceId"
    WHERE i."createdAt" >= ${start} AND i."createdAt" < ${end}`;
  const bills = Number(inv.bills);
  const revenue = round2(Number(inv.revenue));
  const netSales = round2(Number(cost.net));
  const costV = round2(Number(cost.cost));
  const grossProfit = round2(netSales - costV);
  return {
    bills,
    revenue,
    tax: round2(Number(inv.tax)),
    returns: round2(Number(inv.returns)),
    discounts: round2(Number(inv.discounts)),
    netSales,
    cost: costV,
    grossProfit,
    marginPct: netSales > 0 ? round2((grossProfit / netSales) * 100) : 0,
    avgBill: bills > 0 ? round2(revenue / bills) : 0,
  };
}

const delta = (cur, prev) => (prev > 0 ? round2(((cur - prev) / prev) * 100) : cur > 0 ? 100 : 0);

async function overview(from, to) {
  const { start, end } = parseRange(from, to);
  const span = end - start;
  const prevStart = new Date(start.getTime() - span);
  const [totals, previous, invoices, categories, products] = await Promise.all([
    totalsFor(start, end),
    totalsFor(prevStart, start),
    prisma.invoice.findMany({ where: { createdAt: { gte: start, lt: end } }, select: { createdAt: true, totalAmount: true } }),
    prisma.$queryRaw`
      SELECT COALESCE(p."category",'Uncategorised') AS "category", SUM(ii."quantity") AS "qty",
             SUM(ii."total" - ii."taxAmount") AS "net", SUM(ii."costPrice" * ii."quantity") AS "cost"
      FROM "InvoiceItem" ii JOIN "Invoice" i ON i."id" = ii."invoiceId" JOIN "Product" p ON p."id" = ii."productId"
      WHERE i."createdAt" >= ${start} AND i."createdAt" < ${end}
      GROUP BY COALESCE(p."category",'Uncategorised') ORDER BY "net" DESC`,
    prisma.$queryRaw`
      SELECT ii."productId" AS "id", ii."name" AS "name", SUM(ii."quantity") AS "qty",
             SUM(ii."total" - ii."taxAmount") AS "net", SUM(ii."costPrice" * ii."quantity") AS "cost"
      FROM "InvoiceItem" ii JOIN "Invoice" i ON i."id" = ii."invoiceId"
      WHERE i."createdAt" >= ${start} AND i."createdAt" < ${end}
      GROUP BY ii."productId", ii."name" ORDER BY "net" DESC LIMIT 15`,
  ]);

  // daily series (zero-filled) + hour x weekday heatmap, local time
  const daily = new Map();
  for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) daily.set(dayKey(d), { date: dayKey(d), revenue: 0, bills: 0 });
  const heat = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ bills: 0, revenue: 0 })));
  for (const i of invoices) {
    const b = daily.get(dayKey(i.createdAt));
    if (b) {
      b.revenue = round2(b.revenue + i.totalAmount);
      b.bills += 1;
    }
    const d = new Date(i.createdAt);
    const cell = heat[d.getDay()][d.getHours()];
    cell.bills += 1;
    cell.revenue = round2(cell.revenue + i.totalAmount);
  }
  const shape = (r) => {
    const net = round2(Number(r.net));
    const cost = round2(Number(r.cost));
    const profit = round2(net - cost);
    return { ...r, qty: Number(r.qty), net, cost, profit, marginPct: net > 0 ? round2((profit / net) * 100) : 0 };
  };
  return {
    range: { from: dayKey(start), to: dayKey(new Date(end.getTime() - 1)) },
    totals,
    previous,
    deltas: {
      revenue: delta(totals.revenue, previous.revenue),
      grossProfit: delta(totals.grossProfit, previous.grossProfit),
      bills: delta(totals.bills, previous.bills),
      avgBill: delta(totals.avgBill, previous.avgBill),
    },
    daily: [...daily.values()],
    heatmap: heat, // [weekday 0=Sun][hour]
    categories: categories.map(shape),
    topProducts: products.map(shape),
  };
}

// today vs yesterday / this week vs last / this month vs last
async function compare(period) {
  const now = new Date();
  const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let curStart, prevStart, curEnd;
  if (period === 'day') {
    curStart = sod;
    prevStart = new Date(sod.getTime() - 86400000);
  } else if (period === 'week') {
    curStart = new Date(sod);
    curStart.setDate(sod.getDate() - ((sod.getDay() + 6) % 7)); // Monday
    prevStart = new Date(curStart);
    prevStart.setDate(prevStart.getDate() - 7);
  } else {
    curStart = new Date(now.getFullYear(), now.getMonth(), 1);
    prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  }
  curEnd = new Date(sod.getTime() + 86400000);
  // Same elapsed length for a fair like-for-like comparison.
  const elapsed = curEnd - curStart;
  const prevEnd = new Date(prevStart.getTime() + elapsed);
  const [current, previous] = await Promise.all([totalsFor(curStart, curEnd), totalsFor(prevStart, prevEnd)]);
  return {
    period,
    current,
    previous,
    deltas: { revenue: delta(current.revenue, previous.revenue), grossProfit: delta(current.grossProfit, previous.grossProfit), bills: delta(current.bills, previous.bills) },
  };
}

// ---------------- tax summary ----------------

const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

// Region-neutral tax summary (VAT / sales tax): taxable value and tax by rate.
async function taxSummaryCsv(from, to) {
  const { start, end } = parseRange(from, to);
  const rows = await prisma.$queryRaw`
    SELECT ii."taxRate" AS "rate", SUM(ii."total" - ii."taxAmount") AS "taxable", SUM(ii."taxAmount") AS "tax", SUM(ii."total") AS "gross"
    FROM "InvoiceItem" ii JOIN "Invoice" i ON i."id" = ii."invoiceId"
    WHERE i."createdAt" >= ${start} AND i."createdAt" < ${end} GROUP BY ii."taxRate" ORDER BY ii."taxRate"`;
  return toCsv([['Tax rate %', 'Taxable value', 'Tax', 'Gross'], ...rows.map((r) => [r.rate, round2(Number(r.taxable)), round2(Number(r.tax)), round2(Number(r.gross))])]);
}

module.exports = { overview, compare, taxSummaryCsv, totalsFor, dayKey };
