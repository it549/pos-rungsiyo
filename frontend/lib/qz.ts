// Silent receipt printing through QZ Tray, an agent installed on the till
// (https://qz.io). The receipt is the server's own PDF, so Thai text prints
// exactly as it looks on screen. Settings are per device: each till has its
// own printer.


export interface TillPrinter { enabled: boolean; printer: string; drawer: boolean }

const KEY = "till-printer";
const DEFAULTS: TillPrinter = { enabled: false, printer: "80Printer", drawer: true };
// ESC p: pulse the cash drawer wired to the receipt printer.
const OPEN_DRAWER = "\x1B\x70\x00\x19\xFA";

export function tillPrinter(): TillPrinter {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    return { ...DEFAULTS, ...JSON.parse(window.localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function saveTillPrinter(value: TillPrinter) {
  window.localStorage.setItem(KEY, JSON.stringify(value));
}

const text = async (path: string, init?: RequestInit) => {
  const res = await fetch(`/api${path}`, { credentials: "include", ...init });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};

let connecting: Promise<(typeof import("qz-tray"))["default"]> | null = null;

async function connect() {
  connecting ??= (async () => {
    const qz = (await import("qz-tray")).default;
    qz.security.setCertificatePromise((resolve, reject) => { text("/print/qz/certificate").then(resolve, reject); });
    qz.security.setSignatureAlgorithm("SHA512");
    qz.security.setSignaturePromise((request) => (resolve, reject) => {
      text("/print/qz/sign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request }) }).then(resolve, reject);
    });
    return qz;
  })();
  const qz = await connecting;
  if (!qz.websocket.isActive()) await qz.websocket.connect({ retries: 1, delay: 1 });
  return qz;
}

export async function listPrinters(): Promise<string[]> {
  const qz = await connect();
  const found = await qz.printers.find();
  return Array.isArray(found) ? found : [found];
}

async function send(data: unknown[], options: Record<string, unknown> = {}) {
  const qz = await connect();
  const name = await qz.printers.find(tillPrinter().printer);
  await qz.print(qz.configs.create(name, options), data);
}

async function toBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return window.btoa(binary);
}

export async function printReceiptViaQz(invoiceId: number) {
  const res = await fetch(`/api/print/${invoiceId}/pdf?layout=receipt`, { credentials: "include" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  await send([{ type: "pixel", format: "pdf", flavor: "base64", data: await toBase64(await res.blob()) }], { units: "mm", margins: 0, scaleContent: true });
}

export const openDrawerViaQz = () => send([{ type: "raw", format: "command", flavor: "plain", data: OPEN_DRAWER }]);

export async function testSlipViaQz() {
  const html = `<div style="font-family:sans-serif;width:70mm;text-align:center"><h3>ทดสอบการพิมพ์</h3><p>บริษัท รังสิโย จำกัด</p><p>${new Date().toLocaleString("th-TH")}</p></div>`;
  await send([{ type: "pixel", format: "html", flavor: "plain", data: html }], { units: "mm", margins: 0 });
}


// Labels for products with no barcode of their own, printed on receipt paper.
export async function printLabelViaQz(label: HTMLCanvasElement, copies: number) {
  const data = label.toDataURL("image/png").split(",")[1];
  await send([{ type: "pixel", format: "image", flavor: "base64", data }], {
    units: "mm", margins: 0, copies, scaleContent: true, interpolation: "nearest-neighbor",
    size: { width: label.width / 8, height: label.height / 8 },
  });
}
