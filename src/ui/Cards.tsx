import { useState } from "react";
import type { PixllerOrder, RevealedCode, Voucher } from "../core/types";
import { BrandLogo, CopyButton, ErrorState, Icon, Spinner, errorText, useAsync, useUi } from "./common";
import type { MessageKey } from "./i18n";

export function CodeReveal({ voucher }: { voucher: Voucher }) {
  const { client, t } = useUi();
  const [code, setCode] = useState<RevealedCode>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [balance, setBalance] = useState<string>();
  const [sent, setSent] = useState(false);
  const { money } = useUi();

  const reveal = async () => {
    setBusy(true); setErr(undefined);
    try { setCode(await client.revealCode(voucher.id)); } catch (e) { setErr(errorText(e, t)); } finally { setBusy(false); }
  };
  return (
    <div className="px-voucher-body">
      <div className="px-codebox">
        <div>
          <small>{t("code")}</small>
          <code>{code ? code.code : voucher.maskedCode ?? "••••••••"}</code>
        </div>
        {code?.pin && <div><small>{t("pin")}</small><code>{code.pin}</code></div>}
        {code ? <CopyButton value={code.pin ? `${code.code} / ${code.pin}` : code.code} /> :
          <button className="px-iconbtn" onClick={reveal} disabled={busy}>{busy ? <Spinner size={14} /> : Icon.eye()}<span>{t("reveal")}</span></button>}
      </div>
      <div className="px-voucher-actions">
        {voucher.balanceSupported && <button className="px-link" onClick={async () => {
          try { const b = await client.getBalance(voucher.id); setBalance(money(b.balance)); } catch (e) { setErr(errorText(e, t)); }
        }}>{balance ? `${t("balance")}: ${balance}` : t("checkBalance")}</button>}
        <button className="px-link" disabled={sent} onClick={async () => {
          try { await client.resend(voucher.orderId); setSent(true); setTimeout(() => setSent(false), 2500); } catch (e) { setErr(errorText(e, t)); }
        }}>{sent ? t("resent") : t("resend")}</button>
      </div>
      {err && <p className="px-inline-error" role="alert">{err}</p>}
    </div>
  );
}

export function VoucherCard({ voucher }: { voucher: Voucher }) {
  const { t, money, date } = useUi();
  return (
    <article className="px-voucher">
      <header>
        <BrandLogo name={voucher.brandName} src={voucher.logoUrl} size={48} />
        <div><strong>{voucher.brandName}</strong><span>{money(voucher.faceValue)}</span></div>
        {voucher.expiresAt && <small>{t("expires", { date: date(voucher.expiresAt) })}</small>}
      </header>
      <CodeReveal voucher={voucher} />
    </article>
  );
}

export function MyCards({ onBrowse }: { onBrowse: () => void }) {
  const { client, t } = useUi();
  const q = useAsync(() => client.listCards(), []);
  if (q.loading) return <div className="px-state"><Spinner size={24} /></div>;
  if (q.error) return <ErrorState message={errorText(q.error, t)} onRetry={q.reload} />;
  if (!q.data?.length) return <div className="px-state"><span className="px-state-icon">{Icon.gift()}</span><p>{t("noCards")}</p><button className="px-btn" onClick={onBrowse}>{t("browse")}</button></div>;
  return <div className="px-voucher-grid">{q.data.map((v) => <VoucherCard key={v.id} voucher={v} />)}</div>;
}

export function Orders({ onBrowse }: { onBrowse: () => void }) {
  const { client, t, money, date } = useUi();
  const q = useAsync(() => client.listOrders(), []);
  if (q.loading) return <div className="px-state"><Spinner size={24} /></div>;
  if (q.error) return <ErrorState message={errorText(q.error, t)} onRetry={q.reload} />;
  if (!q.data?.length) return <div className="px-state"><p>{t("noOrders")}</p><button className="px-btn" onClick={onBrowse}>{t("browse")}</button></div>;
  return (
    <ul className="px-orders">
      {q.data.map((o: PixllerOrder) => (
        <li key={o.id}>
          <div><strong>{o.brandName ?? t("orderId")}</strong><span>{date(o.createdAt)} · {o.id}</span></div>
          <div className="px-orders-amt"><strong>{money(o.totalAmount)}</strong>{o.pointsUsed > 0 && <span>{o.pointsUsed.toLocaleString()} {t("pts")}</span>}</div>
          <span className={`px-badge px-badge--${o.status}`}>{t(`status_${o.status}` as MessageKey)}</span>
        </li>
      ))}
    </ul>
  );
}
