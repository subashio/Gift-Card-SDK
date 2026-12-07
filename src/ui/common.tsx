import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { PixllerClient } from "../core/client";
import { toError } from "../core/errors";
import type { PixllerTheme } from "../core/types";
import type { MessageKey, Translate } from "./i18n";

export interface UiContext {
  client: PixllerClient; theme: PixllerTheme; t: Translate;
  money: (n: number) => string; num: (n: number) => string; date: (iso: string) => string;
}
export const Ctx = createContext<UiContext | null>(null);
export const useUi = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("Pixller UI context missing");
  return v;
};

export const errorText = (e: unknown, t: Translate): string => {
  const err = toError(e);
  const key = `err_${err.code}` as MessageKey;
  const msg = t(key);
  if (msg !== key) return msg;
  return err.message && err.status >= 400 && err.status < 500 ? err.message : t("err_generic");
};

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true, error: undefined }));
    fn().then((data) => live && set({ data, loading: false }), (error) => live && set({ error, loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...state, reload: () => setN((x) => x + 1) };
}

const svg = (d: ReactNode, size = 18) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
export const Icon = {
  search: () => svg(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>),
  close: () => svg(<path d="M18 6 6 18M6 6l12 12" />),
  arrow: () => svg(<path d="M5 12h14M13 6l6 6-6 6" />),
  check: (s?: number) => svg(<path d="m5 12 5 5 9-10" />, s),
  copy: () => svg(<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>),
  eye: () => svg(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>),
  gift: () => svg(<><rect x="3" y="8" width="18" height="5" rx="1" /><path d="M12 8v13M5 13v8h14v-8M12 8c-2-4-6-3-5 0 .6 1.600 3 1.500 5 0Zm0 0c2-4 6-3 5 0-.6 1.600-3 1.500-5 0Z" /></>),
  alert: () => svg(<><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.500v.01" /></>),
  minus: () => svg(<path d="M5 12h14" />),
  plus: () => svg(<path d="M12 5v14M5 12h14" />),
  star: () => svg(<path d="m12 3 2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9Z" />, 14),
};

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="px-spin" style={{ width: size, height: size }} role="status" aria-label="Loading" />;
}

export function BrandLogo({ name, src, size = 56 }: { name: string; src?: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.26) };
  if (!src || broken) return <span className="px-logo px-logo--fallback" style={{ ...style, fontSize: size * 0.42 }} aria-hidden="true">{name.charAt(0).toUpperCase()}</span>;
  return <img className="px-logo" style={style} src={src} alt="" loading="lazy" onError={() => setBroken(true)} />;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useUi();
  return (
    <div className="px-state" role="alert">
      <span className="px-state-icon">{Icon.alert()}</span>
      <p>{message}</p>
      {onRetry && <button className="px-btn px-btn--soft" onClick={onRetry}>{t("retry")}</button>}
    </div>
  );
}

export function CopyButton({ value }: { value: string }) {
  const { t } = useUi();
  const [ok, setOk] = useState(false);
  return (
    <button className="px-iconbtn" aria-label={t("copy")} title={t("copy")} onClick={async () => {
      try { await navigator.clipboard.writeText(value); } catch {
        const ta = document.createElement("textarea"); ta.value = value; document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); } catch { /* ignore */ } ta.remove();
      }
      setOk(true); setTimeout(() => setOk(false), 1500);
    }}>{ok ? <>{Icon.check()}<span>{t("copied")}</span></> : <>{Icon.copy()}<span>{t("copy")}</span></>}</button>
  );
}
