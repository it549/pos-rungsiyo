"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/Toast";
import { usePasswordConfirm } from "@/components/PasswordConfirm";
import { useTranslation } from "@/components/I18nProvider";
import { api, describeApiError } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import type { ShopSettings } from "@/lib/types";

// A phone screenshot of a bank QR is far bigger than needed: shrink it, keeping
// PNG so the code stays sharp.
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const png = canvas.toDataURL("image/png");
  // Photos compress badly as PNG.
  return png.length < 400_000 ? png : canvas.toDataURL("image/jpeg", 0.9);
}

/** The bank's own "receive money" QR, shown at the till for scan-to-pay. */
export function PaymentQrCard({ settings }: { settings: ShopSettings }) {
  const { show } = useToast();
  const { t } = useTranslation();
  const { withPasswordConfirm } = usePasswordConfirm();
  const queryClient = useQueryClient();

  const save = useMutation({
    mutationFn: (file: File | null) =>
      withPasswordConfirm(t("settings.paymentQr.confirm"), async (confirmPassword) => {
        if (file) return api.put("/settings/payment-qr", { image: await shrink(file), confirmPassword });
        await api.delete("/settings/payment-qr", { confirmPassword });
        return true;
      }),
    onSuccess: (done) => {
      if (!done) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.shopSettings });
      show(t("settings.paymentQr.saved"), "success");
    },
    onError: (e) => show(describeApiError(e, t("settings.paymentQr.failed")), "error"),
  });

  return (
    <Card className="flex max-w-2xl flex-col gap-3 p-6">
      <h2 className="text-base font-semibold text-foreground">{t("settings.paymentQr.title")}</h2>
      <p className="text-sm text-foreground-muted">{t("settings.paymentQr.desc")}</p>
      {settings.paymentQrFile && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/signatures/${settings.paymentQrFile}`} alt={t("settings.paymentQr.title")} className="w-48 rounded-lg border border-border bg-white" />
      )}
      <input
        type="file"
        accept="image/png,image/jpeg"
        aria-label={t("settings.paymentQr.title")}
        disabled={save.isPending}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) save.mutate(file);
        }}
        className="text-sm text-foreground"
      />
      {settings.paymentQrFile && (
        <Button type="button" variant="ghost" className="self-start" disabled={save.isPending} onClick={() => save.mutate(null)}>
          {t("settings.paymentQr.remove")}
        </Button>
      )}
    </Card>
  );
}
