import { useEffect, useMemo, useRef, useState } from "react";
import { PixllerError, toError } from "../core/errors";
import type { Brand, PayWith, PointsBalance, Quote, Voucher } from "../core/types";
import { uuid } from "../core/util";
import { VoucherCard } from "./Cards";
import { Gateway, type GatewayResult } from "./Gateway";
import { BrandLogo, Icon, Spinner, errorText, useUi } from "./common";
import type { MessageKey } from "./i18n";

type Step = "form" | "processing" | "gateway" | "done" | "error";

export function BrandSheet({ brand, onClose, onViewCards }: { brand: Brand; onClose: () => void; onViewCards: () => void }) {
  const { client, theme, t, money, num } = useUi();
  const hasAdapter = client.hasRewardsAdapter;

  const [denom, setDenom] = useState<number | null>(() => {
    const d = theme.behavior.defaultDenomination;
    return d && brand.denominations.includes(d) ? d : brand.denominations[Math.min(1, brand.denominations.length - 1)] ?? brand.range?.min ?? null;
  });
  const [custom, setCustom] = useState("");
  const [qty, setQty] = useState(1);
  const [gift, setGift] = useState(false);
  const [rcpt, setRcpt] = useState({ name: "", email: "", message: "" });
  const [balance, setBalance] = useState<PointsBalance | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteErr, setQuoteErr] = useState<string>();
  const [mixedPts, setMixedPts] = useState<number | null>(null);
  const [maxPts, setMaxPts] = useState(0);
  const [step, setStep] = useState<Step>("form");
  const [stage, setStage] = useState<MessageKey>("creatingOrder");
  const [error, setError] = useState<string>();
  const [gw, setGw] = useState<{ url: string; orderId: string; amount: number } | null>(null);
  const [cards, setCards] = useState<Voucher[]>([]);
  const gwResolve = useRef<(r: GatewayResult) => void>();
  const idemKey = useRef(uuid());
  const dialog = useRef<HTMLDivElement>(null);

  /* ----- pay modes ----- */
  const canPoints = theme.behavior.showPoints && !!balance && balance.points > 0;
  const modes = useMemo<PayWith[]>(() => {
    const allowed = brand.paymentModes ?? ["cash", "points", "mixed"];
    const list = allowed.filter((m) => (m === "cash" ? theme.behavior.showCash : canPoints));
    return list.length ? list : ["cash"];
  }, [brand.paymentModes, theme.behavior.showCash, canPoints]);
  const [payWith, setPayWith] = useState<PayWith>("cash");
  useEffect(() => { if (!modes.includes(payWith)) setPayWith(modes[0]); }, [modes, payWith]);

  useEffect(() => {
    if (!theme.behavior.showPoints) return;
    let live = true;
    client.getPointsBalance().then((b) => live && setBalance(b), () => undefined);
    return () => { live = false; };
  }, [client, theme.behavior.showPoints]);

  /* ----- amount ----- */
  const amount = custom ? Number(custom) : denom;
  const range = brand.range;
  const amountErr = custom && range && (!Number.isFinite(amount) || amount! < range.min || amount! > range.max || (range.step ? (amount! - range.min) % range.step !== 0 : false))
    ? `${t("min")} ${money(range.min)} · ${t("max")} ${money(range.max)}` : undefined;
  const valid = !!amount && amount > 0 && !amountErr;
  const maxQty = brand.maxQuantity ?? 10;
  // Mixed: first ask for the maximum usable points, then let the customer choose how many to apply.
  const pointsToUse = payWith === "mixed" ? mixedPts ?? balance?.points ?? 0 : undefined;
  const PTS_STEP = 100;
  useEffect(() => { setMixedPts(null); setMaxPts(0); }, [amount, qty, payWith]);
  useEffect(() => {
    if (payWith === "mixed" && quote && mixedPts === null && quote.pointsRequired > 0) {
      setMaxPts(quote.pointsRequired);
      setMixedPts(Math.floor(quote.pointsRequired / 2 / PTS_STEP) * PTS_STEP);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote]);

  /* ----- live quote ----- */
  useEffect(() => {
    idemKey.current = uuid();
    setQuoteErr(undefined);
    if (!valid) setQuote(null);
    if (!valid || step !== "form") return;
    const ctrl = new AbortController();
    setQuoting(true);
    const id = setTimeout(() => {
      client.getQuote({ brandId: brand.id, denomination: amount!, quantity: qty, payWith, pointsToUse }, ctrl.signal)
        .then((q) => { setQuote(q); setQuoting(false); })
        .catch((e) => { if (ctrl.signal.aborted) return; setQuote(null); setQuoteErr(errorText(e, t)); setQuoting(false); });
    }, 250);
    return () => { clearTimeout(id); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand.id, amount, qty, payWith, pointsToUse, valid, step]);

  /* ----- a11y: escape + focus trap ----- */
  const busy = step === "processing" || step === "gateway";
  useEffect(() => {
    const el = dialog.current; if (!el) return;
    const prev = (el.getRootNode() as ShadowRoot | Document).activeElement as HTMLElement | null;
    el.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) { e.stopPropagation(); onClose(); }
      if (e.key !== "Tab") return;
      const f = [...el.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea,a[href],iframe,[tabindex]:not([tabindex="-1"])')];
      if (!f.length) return;
      const active = (el.getRootNode() as ShadowRoot).activeElement;
      if (e.shiftKey && (active === f[0] || active === el)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && active === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    el.addEventListener("keydown", onKey);
    return () => { el.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [busy, onClose]);

  /* ----- purchase flow ----- */
  const awaitGateway = (url: string, orderId: string, amt: number) =>
    new Promise<GatewayResult>((resolve) => { gwResolve.current = resolve; setGw({ url, orderId, amount: amt }); setStep("gateway"); });

  const run = async () => {
    if (!quote || !valid) return;
    setError(undefined); setStep("processing"); setStage("creatingOrder");
    let orderId = "";
    try {
      const order = await client.createOrder({
        brandId: brand.id, denomination: amount!, quantity: qty, payWith, pointsToUse, quoteId: quote.quoteId,
        pointsSource: hasAdapter && quote.pointsRequired > 0 ? "adapter" : "server",
        recipient: gift && (rcpt.email || rcpt.name) ? { name: rcpt.name || undefined, email: rcpt.email || undefined, message: rcpt.message || undefined } : undefined,
      }, { idempotencyKey: idemKey.current });
      orderId = order.id;
      if (hasAdapter && quote.pointsRequired > 0) await client.redeemWithPoints(order.id, quote.pointsRequired);

      if (quote.cashAmount > 0) {
        setStage("payment");
        const intent = await client.startPayment(order.id);
        if (intent.status !== "succeeded") {
          if (!intent.checkoutUrl) throw new Error("The payment page is unavailable.");
          if (client.config.checkoutMode === "redirect" && !intent.checkoutUrl.startsWith("sandbox://")) {
            window.location.assign(intent.checkoutUrl); return;
          }
          const result = await awaitGateway(intent.checkoutUrl, order.id, quote.cashAmount);
          if (result === "cancel") { setStep("form"); setGw(null); return; }
          if (result === "failure") { client.emit("payment.failed", { orderId: order.id }); throw new PixllerError(t("failedBody"), "payment_failed", 402); }
        }
        client.emit("payment.succeeded", { orderId: order.id });
      }
      setGw(null); setStep("processing"); setStage("issuing");
      const final = await client.waitForOrder(order.id);
      if (final.status !== "issued") throw new PixllerError(final.failureReason ?? t("failedBody"), "order_failed", 422);
      const all = await client.listCards();
      const mine = all.filter((v) => v.orderId === order.id);
      mine.forEach((v) => client.emit("voucher.issued", v));
      setCards(mine); setStep("done");
    } catch (e) {
      const err = toError(e);
      setGw(null);
      if (err.code === "timeout" && orderId) { setError(t("stillProcessing")); setStep("error"); return; }
      setError(errorText(err, t)); setStep("error");
    }
  };

  /* ----- derived labels ----- */
  const cta = !quote ? t("buy")
    : quote.cashAmount > 0 && quote.pointsRequired > 0 ? t("payMixed", { amount: money(quote.cashAmount + quote.fees), points: num(quote.pointsRequired) })
    : quote.pointsRequired > 0 ? t("redeemPoints", { points: num(quote.pointsRequired) })
    : t("payAmount", { amount: money(quote.cashAmount + quote.fees) });
  const usage = brand.usage === "online" ? t("online") : brand.usage === "in-store" ? t("inStore") : brand.usage === "both" ? t("both") : "";
  const full = theme.components.checkout === "full-page";

  return (
    <div className="px-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div ref={dialog} tabIndex={-1} className={`px-sheet ${full ? "px-sheet--full" : ""}`} role="dialog" aria-modal="true" aria-label={brand.name}>
        <header className="px-sheet-head">
          <BrandLogo name={brand.name} src={brand.logoUrl} size={52} />
          <div><h2>{brand.name}</h2><p>{[usage, brand.validityDays ? t("validFor", { days: brand.validityDays }) : ""].filter(Boolean).join(" · ")}</p></div>
          <button className="px-iconbtn px-iconbtn--round" onClick={onClose} disabled={busy} aria-label={t("close")}>{Icon.close()}</button>
        </header>

        <div className="px-sheet-body">
          {step === "form" && (
            <>
              <p className="px-desc">{brand.description}</p>

              <section className="px-field">
                <label className="px-label">{t("amount")}</label>
                <div className="px-chipset" role="radiogroup" aria-label={t("amount")}>
                  {brand.denominations.map((d) => (
                    <button key={d} role="radio" aria-checked={!custom && denom === d} className={`px-chip ${!custom && denom === d ? "is-on" : ""}`} onClick={() => { setDenom(d); setCustom(""); }}>{money(d)}</button>
                  ))}
                </div>
                {range && (
                  <div className="px-input-wrap">
                    <span>₹</span>
                    <input inputMode="numeric" aria-label={t("customAmount")} placeholder={`${t("customAmount")} (${range.min}–${range.max})`} value={custom}
                      onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 7))} />
                  </div>
                )}
                {amountErr && <p className="px-inline-error">{amountErr}</p>}
              </section>

              <section className="px-field px-row">
                <label className="px-label">{t("quantity")}</label>
                <div className="px-stepper">
                  <button aria-label="−" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>{Icon.minus()}</button>
                  <output aria-live="polite">{qty}</output>
                  <button aria-label="+" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty}>{Icon.plus()}</button>
                </div>
              </section>

              {modes.length > 1 && (
                <section className="px-field">
                  <label className="px-label">{t("payWith")}{balance && <span className="px-muted"> · {t("pointsBalance")}: {num(balance.points)} {t("pts")}</span>}</label>
                  <div className="px-seg" role="radiogroup" aria-label={t("payWith")}>
                    {modes.map((m) => <button key={m} role="radio" aria-checked={payWith === m} className={payWith === m ? "is-on" : ""} onClick={() => setPayWith(m)}>{t(m)}</button>)}
                  </div>
                  {payWith === "mixed" && maxPts > PTS_STEP && mixedPts !== null && (
                    <div className="px-slider">
                      <input type="range" min={0} max={Math.floor(maxPts / PTS_STEP) * PTS_STEP} step={PTS_STEP} value={mixedPts} aria-label={t("points")}
                        onChange={(e) => setMixedPts(Number(e.target.value))} />
                      <div><span>{num(mixedPts)} {t("pts")}</span><span>{t("cashDue")}: {quote ? money(quote.cashAmount) : "�"}</span></div>
                    </div>
                  )}
                </section>
              )}

              {theme.behavior.showGifting && (
                <section className="px-field">
                  <button className={`px-toggle ${gift ? "is-on" : ""}`} role="switch" aria-checked={gift} onClick={() => setGift(!gift)}>
                    <span>{Icon.gift()} {t("giftThis")}</span><i />
                  </button>
                  {gift && (
                    <div className="px-gift">
                      <input aria-label={t("recipientName")} placeholder={t("recipientName")} value={rcpt.name} onChange={(e) => setRcpt({ ...rcpt, name: e.target.value })} />
                      <input type="email" aria-label={t("recipientEmail")} placeholder={t("recipientEmail")} value={rcpt.email} onChange={(e) => setRcpt({ ...rcpt, email: e.target.value })} />
                      <textarea aria-label={t("message")} placeholder={t("message")} rows={2} maxLength={240} value={rcpt.message} onChange={(e) => setRcpt({ ...rcpt, message: e.target.value })} />
                    </div>
                  )}
                </section>
              )}

              <section className="px-summary" aria-live="polite">
                {quoteErr ? <p className="px-inline-error" role="alert">{quoteErr}</p> : !valid ? <p className="px-muted">{t("selectAmount")}</p> : quote ? (
                  <>
                    <div><span>{t("faceValue")}</span><b>{money(quote.faceValue)}</b></div>
                    {quote.pointsRequired > 0 && <div><span>{t("pointsUsed")}</span><b>{num(quote.pointsRequired)} {t("pts")}</b></div>}
                    {quote.fees > 0 && <div><span>{t("fees")}</span><b>{money(quote.fees)}</b></div>}
                    <div className="px-summary-total"><span>{t("youPay")}</span><b>{quote.cashAmount === 0 && quote.pointsRequired > 0 ? `${num(quote.pointsRequired)} ${t("pts")}` : money(quote.cashAmount + quote.fees)}</b></div>
                    {quote.offers?.map((o) => <span key={o.id} className="px-pill">{o.label}</span>)}
                  </>
                ) : <div className="px-summary-load"><Spinner size={16} /></div>}
                {quoting && quote && <span className="px-summary-busy"><Spinner size={12} /></span>}
              </section>

              <button className="px-btn px-btn--block px-btn--lg" disabled={!quote || quoting || !valid || !client.hasSession} onClick={run}>{cta}</button>
              {!client.hasSession && <p className="px-inline-error">{t("signIn")}</p>}

              {brand.redemptionSteps?.length ? (
                <details className="px-details"><summary>{t("howToRedeem")}</summary><ol>{brand.redemptionSteps.map((s) => <li key={s}>{s}</li>)}</ol></details>
              ) : null}
              {brand.terms && <details className="px-details"><summary>{t("terms")}</summary><p>{brand.terms}</p></details>}
            </>
          )}

          {step === "processing" && (
            <div className="px-progress" role="status" aria-live="polite"><Spinner size={34} /><h3>{t(stage)}</h3><p>{t("working")}</p></div>
          )}

          {step === "gateway" && gw && (
            <Gateway url={gw.url} orderId={gw.orderId} amount={gw.amount} onResult={(r) => gwResolve.current?.(r)} />
          )}

          {step === "done" && (
            <div className="px-done">
              <span className="px-success">{Icon.check(30)}</span>
              <h3>{t("successTitle")}</h3>
              <div className="px-voucher-grid px-voucher-grid--single">{cards.map((v) => <VoucherCard key={v.id} voucher={v} />)}</div>
              <button className="px-btn px-btn--block" onClick={onClose}>{t("done")}</button>
              {theme.behavior.showHistory && <button className="px-link" onClick={onViewCards}>{t("viewMyCards")}</button>}
            </div>
          )}

          {step === "error" && (
            <div className="px-done" role="alert">
              <span className="px-fail">{Icon.alert()}</span>
              <h3>{t("failedTitle")}</h3>
              <p className="px-muted">{error}</p>
              <button className="px-btn px-btn--block" onClick={() => { setStep("form"); idemKey.current = uuid(); }}>{t("retry")}</button>
              <button className="px-link" onClick={onClose}>{t("close")}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
