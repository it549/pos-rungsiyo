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

// The two lines a Thai tax invoice needs when prices include VAT:
// [label, amount] for the value before tax and for the tax itself.
function vatLines(invoice) {
  const rates = [...new Set((invoice.items || []).map((i) => i.taxRate).filter((r) => r > 0))];
  const before = Math.round((invoice.totalAmount - invoice.taxAmount) * 100) / 100;
  return [
    ['จำนวนเงินก่อนภาษี', before],
    [rates.length === 1 ? `ภาษีมูลค่าเพิ่ม ${rates[0]}%` : 'ภาษีมูลค่าเพิ่ม', invoice.taxAmount],
  ];
}

module.exports = { vatLines, FOOTER, payment, customerName, date, dateTime };
