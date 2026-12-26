"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ShoppingBasket } from "lucide-react";
import { DISPLAY_CHANNEL, type DisplayState } from "@/lib/display";
import { useTranslation } from "@/components/I18nProvider";
import { PromptPayQr } from "@/components/PromptPayQr";
import { localeOf } from "@/lib/i18n";

// Second-screen display for the customer. Mirrors the cashier's cart via
// BroadcastChannel (same browser, same machine) — open it from POS Checkout
// and drag the window to the customer-facing monitor.
export default function CustomerDisplay() {
  const [s, setS] = useState<DisplayState | null>(null);
  const { t, language } = useTranslation();

  const [link, setLink] = useState<"local" | "connecting" | "live" | "offline" | "invalid">("local");

  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const every = setInterval(tick, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, []);

  // Keep the item just scanned in view on a long bill.
  const latest = useRef<HTMLLIElement>(null);
  const lineCount = s?.lines.length ?? 0;
  // The braces matter: scrollIntoView may return a promise, which React would
  // try to call as the effect's cleanup.
  useEffect(() => {
    latest.current?.scrollIntoView({ block: "nearest" });
  }, [lineCount]);

  // Same-browser window: instant updates over BroadcastChannel.
  useEffect(() => {
    const ch = new BroadcastChannel(DISPLAY_CHANNEL);
    ch.onmessage = (e: MessageEvent<DisplayState>) => setS(e.data);
    return () => ch.close();
  }, []);

  // Another device (phone / tablet / other PC): /display?key=… polls the
  // server once a second; an unchanged cart costs a few bytes.
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("key");
    if (!key) return;
    const viewer = Math.random().toString(36).slice(2, 10);
    let since = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    setLink("connecting");
    async function tick() {
      try {
        const res = await fetch(`/api/display/state?key=${encodeURIComponent(key!)}&since=${since}&v=${viewer}`, { cache: "no-store" });
        if (res.status === 403) {
          setLink("invalid");
          return; // wrong link — stop polling
        }
        if (!res.ok) throw new Error(String(res.status));
        const d = (await res.json()) as { seq: number; changed: boolean; state?: DisplayState | null };
        since = d.seq;
        if (d.changed) setS(d.state ?? null);
        setLink("live");
      } catch {
        setLink("offline");
      }
      if (!stopped) timer = setTimeout(tick, 1000);
    }
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  // A display opened by link has no login; the same-browser window does.
  const paymentImage = (name: string) => {
    const key = new URLSearchParams(window.location.search).get("key");
    return key ? `/api/display/payment-qr?key=${encodeURIComponent(key)}&v=${name}` : `/api/signatures/${name}`;
  };

  const money = (n: number) => `${s?.symbol ?? ""}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const idle = !s || (s.lines.length === 0 && !s.thankYou);
  const locale = localeOf(language);

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-[#eef4fa] text-[#0b2a40]">
      <header className="flex items-center justify-between gap-4 bg-gradient-to-r from-[var(--navy-950)] to-[var(--navy-900)] px-6 py-4 text-white lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-12 w-12 shrink-0 rounded-xl" />
          <h1 className="truncate text-2xl font-semibold tracking-tight lg:text-3xl">{s?.shopName || t("display.welcome")}</h1>
        </div>
        <div className="shrink-0 text-right">
          {link === "offline" && <p className="text-sm text-amber-300">{t("display.reconnecting")}</p>}
          {now && (
            <>
              <p className="tabular text-2xl font-semibold leading-none">{now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</p>
              <p className="mt-1 text-sm text-white/70">{now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}</p>
            </>
          )}
        </div>
      </header>

      {link === "invalid" ? (
        <div role="alert" className="flex flex-1 items-center justify-center p-8 text-center">
          <p className="max-w-md text-2xl">{t("display.invalidLink")}</p>
        </div>
      ) : s?.thankYou ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <CheckCircle2 className="h-28 w-28 text-emerald-500" aria-hidden="true" />
          <p className="text-5xl font-semibold tracking-tight lg:text-6xl">{t("display.thankYou")}</p>
          <p className="text-2xl text-[#0b2a40]/60">{t("display.visitAgain")}</p>
        </div>
      ) : idle ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-full.png" alt="" className="w-72 max-w-[70vw] rounded-3xl lg:w-96" />
          <p className="text-4xl font-semibold tracking-tight">{t("display.welcome")}</p>
          <p className="text-xl text-[#0b2a40]/60">{t("display.hello")}</p>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_28rem] lg:grid-rows-1 lg:p-8">
          <section className="flex min-h-0 flex-col rounded-3xl bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#0b2a40]/10 px-6 py-4">
              <ShoppingBasket className="h-5 w-5 text-[#0069ad]" aria-hidden="true" />
              <h2 className="text-lg font-semibold">{t("display.items")}</h2>
              <span className="tabular ml-auto rounded-full bg-[#e3f2fc] px-3 py-0.5 text-sm font-medium text-[#0069ad]">{s!.lines.length}</span>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto p-3" aria-label={t("display.items")}>
              {s!.lines.map((l, i) => {
                const isLatest = i === s!.lines.length - 1;
                return (
                  <li key={i} ref={isLatest ? latest : undefined} className={`flex items-center gap-4 rounded-2xl px-4 py-3 ${isLatest ? "bg-[#e3f2fc]" : ""}`}>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xl font-medium lg:text-2xl">{l.name}</p>
                      <p className="tabular mt-0.5 text-base text-[#0b2a40]/55">
                        {l.qty}
                        {l.unit ? ` ${l.unit}` : ""} × {money(l.price)}
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-2xl font-semibold">{money(l.total)}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto">
            {s!.pay && (
              <div className="flex flex-col items-center gap-3 rounded-3xl bg-white p-5 shadow-sm">
                <p className="text-xl font-semibold text-[#0069ad]">{t("display.scanToPay")}</p>
                {s!.pay.payload ? (
                  <PromptPayQr payload={s!.pay.payload} className="w-full max-w-[min(18rem,36vh)]" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={paymentImage(s!.pay.image!)} alt="QR" className="max-h-[42vh] w-auto max-w-full rounded-xl" />
                )}
              </div>
            )}
            <div className="mt-auto rounded-3xl bg-gradient-to-br from-[var(--navy-900)] to-[var(--navy-950)] p-6 text-white shadow-sm">
              {s!.discount > 0 && (
                <p className="tabular mb-1 flex justify-between text-lg text-emerald-300">
                  <span>{t("display.discount")}</span>
                  <span>- {money(s!.discount)}</span>
                </p>
              )}
              {s!.tax > 0 && (
                <p className="tabular mb-1 flex justify-between text-base text-white/65">
                  <span>{t("display.gstIncluded")}</span>
                  <span>{money(s!.tax)}</span>
                </p>
              )}
              <p className="text-lg text-white/75">{t("display.total")}</p>
              {/* The amount collected can differ from the bill (old due, store credit). */}
              <p className="tabular text-right text-6xl font-semibold tracking-tight">{money(s!.pay?.amount ?? s!.total)}</p>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
