import { createElement, useEffect, useRef, type ReactElement } from "react";
import { PixllerClient } from "@pixller/web-sdk";
import type { MountHandle, PixllerConfig, PixllerThemeInput, RewardsAdapter, SessionExpiredHandler } from "@pixller/web-sdk";

export interface PixllerStoreProps {
  config: PixllerConfig;
  /** Short-lived customer token minted by your backend via POST /v1/sessions. */
  sessionToken?: string;
  onSessionExpired?: SessionExpiredHandler;
  customerRef?: string;
  rewardsProvider?: RewardsAdapter;
  theme?: PixllerThemeInput;
  screen?: "store" | "cards" | "orders";
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Embeds the store. Safe in Next.js: it renders an empty <div> on the server and
 * mounts the Shadow-DOM store after hydration, so no `dynamic(ssr:false)` is needed.
 */
export function PixllerStore(props: PixllerStoreProps): ReactElement {
  const host = useRef<HTMLDivElement>(null);
  const client = useRef<PixllerClient>();
  const latest = useRef(props);
  latest.current = props;
  const { sessionToken, rewardsProvider, theme, customerRef } = props;
  const configKey = JSON.stringify([props.config.tenantId, props.config.environment, props.config.apiBaseUrl, props.config.locale, props.config.mock, props.config.checkoutMode, props.screen]);

  useEffect(() => {
    let handle: MountHandle | undefined;
    let cancelled = false;
    const p = latest.current;
    const c = (client.current = new PixllerClient());
    c.init({
      ...p.config,
      // always call the latest callbacks, never a stale closure
      onEvent: (e) => latest.current.config.onEvent?.(e),
      onOrderCreated: (o) => latest.current.config.onOrderCreated?.(o),
      onPaymentSuccess: (d) => latest.current.config.onPaymentSuccess?.(d),
      onPaymentFailed: (d) => latest.current.config.onPaymentFailed?.(d),
      onCardIssued: (v) => latest.current.config.onCardIssued?.(v),
      onError: (e) => latest.current.config.onError?.(e),
      onClose: () => latest.current.config.onClose?.(),
      onReady: () => latest.current.config.onReady?.(),
    });
    if (p.sessionToken) c.setSession(p.sessionToken, { onExpired: () => latest.current.onSessionExpired?.(), customerRef: p.customerRef });
    if (p.rewardsProvider) c.setRewardsProvider(p.rewardsProvider);
    if (host.current) {
      c.mount(host.current, { screen: p.screen, theme: p.theme }).then((h) => { if (cancelled) h.unmount(); else handle = h; }, (e) => p.config.onError?.(e));
    }
    return () => { cancelled = true; handle?.unmount(); client.current = undefined; };
  }, [configKey]);

  useEffect(() => {
    const c = client.current;
    if (c && sessionToken) c.setSession(sessionToken, { onExpired: () => latest.current.onSessionExpired?.(), customerRef });
  }, [sessionToken, customerRef, configKey]);
  useEffect(() => { client.current?.setRewardsProvider(rewardsProvider ?? null); }, [rewardsProvider, configKey]);
  useEffect(() => { if (theme) client.current?.setTheme(theme); }, [JSON.stringify(theme), configKey]);

  return createElement("div", { ref: host, className: props.className, style: props.style, "data-pixller-store": "" });
}

export { PixllerClient };
