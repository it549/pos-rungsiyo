"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/Toast";
import { useTranslation } from "@/components/I18nProvider";
import { listPrinters, openDrawerViaQz, saveTillPrinter, testSlipViaQz, tillPrinter, type TillPrinter } from "@/lib/qz";

const noSubscribe = () => () => {};
const onClient = () => true;
const onServer = () => false;

// Per-device printer setup. Rendered only in the browser, where the saved
// choice lives.
export function TillPrinterCard() {
  const ready = useSyncExternalStore(noSubscribe, onClient, onServer);
  return ready ? <Form /> : null;
}

function Form() {
  const { t } = useTranslation();
  const { show } = useToast();
  const [value, setValue] = useState<TillPrinter>(tillPrinter);
  const [printers, setPrinters] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const change = (patch: Partial<TillPrinter>) => {
    const next = { ...value, ...patch };
    setValue(next);
    saveTillPrinter(next);
  };
  async function run(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      console.error(err);
      show(t("qz.failed"), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-2xl p-6">
      <h3 className="text-sm font-semibold">{t("qz.title")}</h3>
      <p className="mb-4 mt-1 text-xs text-foreground-muted">{t("qz.desc")}</p>
      <div className="flex flex-col gap-4">
        <Toggle label={t("qz.enable")} description={t("qz.enableDesc")} checked={value.enabled} onChange={(enabled) => change({ enabled })} />
        <Field label={t("qz.printer")} list="till-printers" value={value.printer} onChange={(e) => change({ printer: e.target.value })} />
        <datalist id="till-printers">{printers.map((p) => <option key={p} value={p} />)}</datalist>
        {printers.length > 0 && <p className="text-xs text-foreground-muted">{t("qz.found")} {printers.join(", ")}</p>}
        <Toggle label={t("qz.drawer")} description={t("qz.drawerDesc")} checked={value.drawer} onChange={(drawer) => change({ drawer })} />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => run(async () => setPrinters(await listPrinters()))}>{t("qz.find")}</Button>
          <Button variant="secondary" disabled={busy} onClick={() => run(async () => { await testSlipViaQz(); show(t("qz.sent"), "success"); })}>{t("qz.test")}</Button>
          <Button variant="secondary" disabled={busy} onClick={() => run(openDrawerViaQz)}>{t("qz.openDrawer")}</Button>
        </div>
      </div>
    </Card>
  );
}
