import { useEffect, useRef } from "react";
import { Spinner, useUi } from "./common";

export type GatewayResult = "success" | "failure" | "cancel";

/** Hosts the Pixller payment page (iframe) or the built-in sandbox gateway. */
export function Gateway({ url, orderId, amount, onResult }: { url: string; orderId: string; amount: number; onResult: (r: GatewayResult) => void }) {
  const { client, t, money } = useUi();
  const done = useRef(false);
  const finish = (r: GatewayResult) => { if (!done.current) { done.current = true; onResult(r); } };
  const sandbox = url.startsWith("sandbox://");

  useEffect(() => {
    if (sandbox) return;
    let origin = "";
    try { origin = new URL(url).origin; } catch { /* invalid url handled below */ }
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== origin) return;
      const d = e.data as { type?: string; status?: string; orderId?: string } | null;
      if (d?.type !== "pixller.payment" || (d.orderId && d.orderId !== orderId)) return;
      finish(d.status === "success" ? "success" : "failure");
    };
    window.addEventListener("message", onMsg);
    // The gateway webhook is the source of truth: poll the order as the authoritative signal.
    const ctrl = new AbortController();
    const poll = setInterval(async () => {
      try {
        const o = await client.getOrder(orderId, ctrl.signal);
        if (o.status === "failed" || o.status === "expired") finish("failure");
        else if (o.status !== "created" && o.status !== "payment_pending") finish("success");
      } catch { /* keep polling */ }
    }, 2500);
    return () => { window.removeEventListener("message", onMsg); clearInterval(poll); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, orderId]);

  if (sandbox) {
    return (
      <div className="px-gateway px-gateway--sandbox">
        <span className="px-pill">{t("sandboxGateway")}</span>
        <h3>{money(amount)}</h3>
        <p>{t("sandboxNote")}</p>
        <button className="px-btn px-btn--block" onClick={async () => { await client._sandboxSettle(orderId, "success").catch(() => undefined); finish("success"); }}>{t("sandboxPay")}</button>
        <button className="px-btn px-btn--soft px-btn--block" onClick={async () => { await client._sandboxSettle(orderId, "failure").catch(() => undefined); finish("failure"); }}>{t("sandboxFail")}</button>
        <button className="px-link" onClick={() => finish("cancel")}>{t("cancel")}</button>
      </div>
    );
  }
  return (
    <div className="px-gateway">
      <div className="px-gateway-frame">
        <div className="px-gateway-loading"><Spinner size={22} /><span>{t("openGateway")}</span></div>
        <iframe title={t("payment")} src={url} allow="payment *" sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-top-navigation-by-user-activation" />
      </div>
      <button className="px-link" onClick={() => finish("cancel")}>{t("cancel")}</button>
    </div>
  );
}
