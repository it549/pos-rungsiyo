// A keyboard-wedge scanner presses physical keys, so with the computer on the
// Thai (Kedmanee) layout a barcode arrives as Thai characters. Turn them back
// into the keys that were pressed.
const SHIFTED: [string, string] = ['~!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:"ZXCVBNM<>?', '%+๑๒๓๔ู฿๕๖๗๘๙๐"ฎฑธํ๊ณฯญฐ,ฅฤฆฏโฌ็๋ษศซ.()ฉฮฺ์?ฒฬฦ'];
const PLAIN: [string, string] = ["`1234567890-=qwertyuiop[]\\asdfghjkl;'zxcvbnm,./", "_ๅ/-ภถุึคตจขชๆไำพะัีรนยบลฃฟหกดเ้่าสวงผปแอิืทมใฝ"];

const toLatin = new Map<string, string>();
// Plain keys last: where both produce a character, barcodes mean the digit row.
for (const [latin, thai] of [SHIFTED, PLAIN]) Array.from(thai).forEach((ch, i) => toLatin.set(ch, latin[i]));

export function fromThaiLayout(code: string): string {
  // "/" and "-" are the 2 and 3 keys, so a code of only those is Thai too.
  if (!/[฀-๿]/.test(code) && !/^[/-]+$/.test(code)) return code;
  return Array.from(code, (ch) => toLatin.get(ch) ?? ch).join("");
}
