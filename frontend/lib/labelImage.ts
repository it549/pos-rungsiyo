// A product label drawn for an 80mm receipt printer: 576 dots (72mm) wide at
// 203dpi. Drawn on a canvas so Thai text prints as it looks on screen.
import JsBarcode from "jsbarcode";
import { formatMoney } from "./format";
import { effectivePrice } from "./quote";
import type { Product } from "./types";
import { wrapText } from "./wrapText";

export const LABEL_WIDTH = 576;
export const DOTS_PER_MM = 8;

function barcodeCanvas(value: string) {
  const canvas = document.createElement("canvas");
  // Whole-dot bar widths keep the bars crisp; use the widest that fits.
  for (const width of [3, 2, 1]) {
    const options = { width, height: 110, fontSize: 26, margin: 10 * width };
    try {
      JsBarcode(canvas, value, { ...options, format: "EAN13" });
    } catch {
      JsBarcode(canvas, value, { ...options, format: "CODE128" });
    }
    if (canvas.width <= LABEL_WIDTH) break;
  }
  return canvas;
}

export async function labelImage({ name, barcode, price }: { name: string; barcode: string; price?: string }): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const nameFont = `600 30px ${family}`;
  ctx.font = nameFont;
  const lines = wrapText(name, LABEL_WIDTH - 24, (s) => ctx.measureText(s).width, 3);
  const bars = barcodeCanvas(barcode);
  const barsWidth = Math.min(bars.width, LABEL_WIDTH);
  const barsHeight = Math.round((bars.height * barsWidth) / bars.width);

  // Resizing a canvas resets its context, so size it before drawing.
  canvas.width = LABEL_WIDTH;
  canvas.height = 16 + lines.length * 40 + barsHeight + (price ? 52 : 0) + 32;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = nameFont;
  let y = 16;
  for (const line of lines) {
    ctx.fillText(line, LABEL_WIDTH / 2, y);
    y += 40;
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bars, Math.round((LABEL_WIDTH - barsWidth) / 2), y, barsWidth, barsHeight);
  y += barsHeight;
  if (price) {
    ctx.font = `700 40px ${family}`;
    ctx.fillText(price, LABEL_WIDTH / 2, y);
    y += 52;
  }
  // Where to cut.
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(0, canvas.height - 6);
  ctx.lineTo(LABEL_WIDTH, canvas.height - 6);
  ctx.stroke();
  return canvas;
}

export function productLabel(product: Product, currencySymbol: string) {
  const price = effectivePrice(product);
  return labelImage({ name: product.name, barcode: product.barcode, price: price > 0 ? formatMoney(price, currencySymbol) : undefined });
}
