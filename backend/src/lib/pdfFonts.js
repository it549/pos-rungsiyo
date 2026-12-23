// The PDF core fonts have no Thai glyphs, so documents embed Sarabun
// (SIL OFL 1.1, see assets/fonts/OFL.txt).
const path = require('path');

const FONT = 'Sarabun';
const FONT_BOLD = 'Sarabun-Bold';
const dir = path.join(__dirname, '../../assets/fonts');
const words = new Intl.Segmenter('th', { granularity: 'word' });

// Thai has no spaces between words, so pdfkit would break a long line in the
// middle of a syllable. A zero-width space marks each word boundary as a
// place where the line may wrap.
function thaiWrap(value) {
  return String(value ?? '').replace(/[\u0E00-\u0E7F]+/g, (run) => Array.from(words.segment(run), (s) => s.segment).join('\u200B'));
}

// Registers the fonts and makes every text/measure call on `doc` Thai-aware.
function usePdfFonts(doc) {
  doc.registerFont(FONT, path.join(dir, 'Sarabun-Regular.ttf'));
  doc.registerFont(FONT_BOLD, path.join(dir, 'Sarabun-Bold.ttf'));
  for (const method of ['text', 'heightOfString', 'widthOfString']) {
    const original = doc[method];
    doc[method] = function (value, ...rest) {
      return original.call(this, typeof value === 'string' ? thaiWrap(value) : value, ...rest);
    };
  }
  doc.font(FONT);
}

module.exports = { usePdfFonts, thaiWrap, FONT, FONT_BOLD };
