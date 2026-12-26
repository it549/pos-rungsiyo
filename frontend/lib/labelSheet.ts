// An A4 sheet of barcodes for products that cannot carry a sticker each, to keep
// at the counter and scan from. It goes through the browser's print dialog, so it
// can be saved as a PDF or sent to any A4 printer, with Thai text as on screen.
import JsBarcode from "jsbarcode";

export interface SheetLabel { name: string; barcode: string; price?: string }

// Lives only while printing, so it cannot affect printing anything else.
const CSS = `
.label-sheet { display: none; }
@media print {
  @page { size: A4; margin: 10mm; }
  html, body { background: #fff !important; height: auto !important; }
  body > *:not(.label-sheet) { display: none !important; }
  .label-sheet { display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 34mm; color: #000; }
  .label-sheet > div { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1mm; overflow: hidden; padding: 1.5mm 2mm; border: 0.2mm dashed #999; text-align: center; break-inside: avoid; }
  .label-sheet p { margin: 0; font-size: 8pt; line-height: 1.3; max-height: 2.6em; overflow: hidden; overflow-wrap: anywhere; }
  .label-sheet svg { max-width: 100%; height: 16mm; flex-shrink: 0; }
  .label-sheet b { font-size: 10pt; line-height: 1.2; }
}
`;

function barcodeSvg(value: string) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const options = { width: 2, height: 60, fontSize: 18, margin: 20 };
  try {
    JsBarcode(svg, value, { ...options, format: "EAN13" });
  } catch {
    JsBarcode(svg, value, { ...options, format: "CODE128" });
  }
  return svg;
}

export function printLabelSheet(labels: SheetLabel[]) {
  const sheet = document.createElement("div");
  sheet.className = "label-sheet";
  const style = document.createElement("style");
  style.textContent = CSS;
  // In <head>, so it does not take up a cell of the grid.
  document.head.append(style);
  for (const label of labels) {
    const cell = document.createElement("div");
    const name = document.createElement("p");
    name.textContent = label.name;
    cell.append(name, barcodeSvg(label.barcode));
    if (label.price) {
      const price = document.createElement("b");
      price.textContent = label.price;
      cell.append(price);
    }
    sheet.append(cell);
  }
  document.body.append(sheet);
  window.addEventListener(
    "afterprint",
    () => {
      sheet.remove();
      style.remove();
    },
    { once: true }
  );
  window.print();
}
