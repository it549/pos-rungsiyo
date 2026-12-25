// PromptPay QR text (Thai QR Payment, EMVCo format) with the amount filled in.
// The ID is a mobile number (10 digits), a tax / citizen ID (13) or an e-wallet (15).

const field = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

// CRC-16/CCITT-FALSE, required as the last field.
function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export const isPromptPayId = (id: string) => /^(0\d{9}|\d{13}|\d{15})$/.test(id);

export function promptPayPayload(id: string, amount?: number): string {
  if (!isPromptPayId(id)) throw new Error("Invalid PromptPay ID");
  const target =
    id.length === 10 ? field("01", `0066${id.slice(1)}`) : field(id.length === 13 ? "02" : "03", id);
  const body =
    field("00", "01") +
    // 12 = made for one payment (carries an amount), 11 = reusable.
    field("01", amount ? "12" : "11") +
    field("29", field("00", "A000000677010111") + target) +
    field("58", "TH") +
    field("53", "764") +
    (amount ? field("54", amount.toFixed(2)) : "") +
    "6304";
  return body + crc16(body);
}
