// Shared wording for printed documents (receipt, A4 invoice, purchase order).
// Thai print on the raw ESC/POS path is not supported, so it keeps its own.
const FOOTER = 'ขอบคุณที่ใช้บริการ';
const WALK_IN = 'ลูกค้าทั่วไป';

const PAYMENT = { CASH: 'เงินสด', CARD: 'บัตร' };
const payment = (method) => PAYMENT[method] || method;

// The sale stores the placeholder name in English when no customer was picked.
const customerName = (name) => (!name || name === 'Walk-in Customer' ? WALK_IN : name);

// Buddhist-era dates in Thai time, whatever zone the server runs in.
const ZONE = { timeZone: 'Asia/Bangkok' };
const date = (d) => new Date(d).toLocaleDateString('th-TH', { ...ZONE, day: 'numeric', month: 'short', year: 'numeric' });
const dateTime = (d) => new Date(d).toLocaleString('th-TH', { ...ZONE, dateStyle: 'short', timeStyle: 'short' });

module.exports = { FOOTER, payment, customerName, date, dateTime };
