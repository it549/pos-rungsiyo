"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** The QR a customer scans to pay; drawn on this device, nothing is sent out. */
export function PromptPayQr({ payload, className }: { payload: string; className?: string }) {
  const [image, setImage] = useState<{ payload: string; url: string } | null>(null);

  useEffect(() => {
    let current = true;
    QRCode.toDataURL(payload, { width: 480, margin: 2 }).then((url) => current && setImage({ payload, url }));
    return () => {
      current = false;
    };
  }, [payload]);

  // Never show the code of a previous amount while the new one is drawn.
  if (image?.payload !== payload) return <div className={`aspect-square ${className ?? ""}`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image.url} alt="PromptPay QR" className={`aspect-square bg-white ${className ?? ""}`} />;
}
