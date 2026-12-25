// Shared wording for printed documents (receipt, A4 invoice, purchase order).
// Thai print on the raw ESC/POS path is not supported, so it keeps its own.
const FOOTER = 'ขอบคุณที่ใช้บริการ';
// The name on a bill with no customer picked.
const CASH_SALE = 'ขายเงินสด';

const PAYMENT = { CASH: 'เงินสด', CARD: 'บัตร', QR: 'สแกนจ่าย' };
const payment = (method) => PAYMENT[method] || method;

// Older bills stored an English placeholder.
const customerName = (name) => (!name || name === 'Walk-in Customer' ? CASH_SALE : name);

// "เลขประจำตัวผู้เสียภาษี …" with the branch a tax invoice must name.
const taxIdLine = (invoice) => {
  if (!invoice.customerGstin) return null;
  const branch = !invoice.customerBranch ? '' : invoice.customerBranch === '00000' ? ' (สำนักงานใหญ่)' : ` (สาขาที่ ${invoice.customerBranch})`;
  return `เลขประจำตัวผู้เสียภาษี ${invoice.customerGstin}${branch}`;
};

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

module.exports = { vatLines, taxIdLine, CASH_SALE, FOOTER, payment, customerName, date, dateTime };
