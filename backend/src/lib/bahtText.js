// Amount in Thai words for printed bills, e.g. 121.50 -> "หนึ่งร้อยยี่สิบเอ็ดบาทห้าสิบสตางค์".
const DIGITS = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const PLACES = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

// Reads a non-negative integer. "เอ็ด" is a trailing 1 that follows anything else.
function readInt(n) {
  if (n >= 1e6) {
    const rest = n % 1e6;
    return `${readInt(Math.floor(n / 1e6))}ล้าน${rest === 1 ? 'เอ็ด' : readInt(rest)}`;
  }
  const s = String(n);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i]);
    const place = s.length - 1 - i;
    if (d === 0) continue;
    if (place === 0 && d === 1 && out) out += 'เอ็ด';
    else if (place === 1 && d === 1) out += 'สิบ';
    else if (place === 1 && d === 2) out += 'ยี่สิบ';
    else out += DIGITS[d] + PLACES[place];
  }
  return out;
}

function bahtText(amount) {
  const satang = Math.round(Math.abs(amount) * 100);
  const baht = Math.floor(satang / 100);
  const rest = satang % 100;
  if (!baht && !rest) return 'ศูนย์บาทถ้วน';
  const sign = amount < 0 ? 'ลบ' : '';
  const major = baht ? `${readInt(baht)}บาท` : '';
  return sign + major + (rest ? `${readInt(rest)}สตางค์` : 'ถ้วน');
}

module.exports = { bahtText };
