// Money is stored as exact NUMERIC, which Prisma hands back as Decimal
// objects. The app works in plain numbers (rounded to 2 places where it
// calculates), so results are converted once, here, on the way out of the
// database.
const { Prisma } = require('@prisma/client');

function toPlainNumbers(value) {
  if (Prisma.Decimal.isDecimal(value)) return value.toNumber();
  if (Array.isArray(value)) return value.map(toPlainNumbers);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toPlainNumbers(v)]));
  }
  return value;
}

module.exports = { toPlainNumbers };
