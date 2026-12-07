import { PixllerError, toError } from "./errors";
import { MockTransport } from "./mock";
import { mergeTheme } from "./theme";
import { HttpTransport, SessionStore, type Transport } from "./transport";
import type {
  Brand, Category, CreateOrderInput, MountHandle, MountOptions, OpenOptions, OrderStatus, PaymentIntent,
  PixllerConfig, PixllerEvent, PixllerEventType, PixllerOrder, PixllerTheme, PixllerThemeInput,
  PointsBalance, Quote, QuoteRequest, RevealedCode, RewardsAdapter, SessionExpiredHandler, SessionOptions, Voucher,
} from "./types";
import { asList, isBrowser, sleep, uuid } from "./util";

export const SDK_VERSION = "0.3.0";
const TERMINAL: OrderStatus[] = ["issued", "failed", "refunded", "expired"];

type Listener = (e: PixllerEvent) => void;

export class PixllerClient {
  private cfg?: PixllerConfig;
  private transport?: Transport;
  private session = new SessionStore();
  private adapter?: RewardsAdapter;
  private listeners = new Map<string, Set<Listener>>();
  private subs = new Set<() => void>();
  private mounts = new Set<MountHandle>();
  private remote?: PixllerThemeInput;
  private local: (PixllerThemeInput | undefined)[] = [];
  /** True when running on the built-in offline simulator. */
  isSandboxSimulator = false;
  readonly version = SDK_VERSION;

  /* ----------------------------- setup ----------------------------- */
  init(config: PixllerConfig): this {
    if (!config || typeof config !== "object") throw new PixllerError("init() needs a config object.", "invalid_config");
    if (!config.tenantId || typeof config.tenantId !== "string") throw new PixllerError("tenantId is required.", "invalid_config");
    const env = config.environment ?? "sandbox";
    if (env !== "sandbox" && env !== "production") throw new PixllerError('environment must be "sandbox" or "production".', "invalid_config");
    const mock = config.mock ?? (env === "sandbox" && !config.apiBaseUrl);
    if (!mock && !config.apiBaseUrl) throw new PixllerError("apiBaseUrl is required unless the sandbox simulator is used.", "invalid_config");
    if (mock && env === "production") throw new PixllerError("The simulator cannot be used in production.", "invalid_config");
    if (config.apiBaseUrl && env === "production" && !/^https:\/\//i.test(config.apiBaseUrl)) {
      throw new PixllerError("apiBaseUrl must use https in production.", "invalid_config");
    }
    this.cfg = { ...config, environment: env };
    this.local = [config.theme];
    this.isSandboxSimulator = mock;
    this.transport = mock ? new MockTransport() : new HttpTransport({
      baseUrl: config.apiBaseUrl!.replace(/\/+$/, ""), tenantId: config.tenantId, locale: config.locale ?? "en",
      timeoutMs: config.requestTimeoutMs ?? 20_000, sdkVersion: SDK_VERSION, session: this.session,
    });
    if (config.remoteTheme && !mock) void this.loadRemoteTheme();
    this.emit("ready");
    return this;
  }

  get initialised() { return !!this.cfg; }
  get config(): PixllerConfig { return this.need(); }
  get theme(): PixllerTheme { return mergeTheme(this.remote, ...this.local); }
  get customerRef() { return this.session.customerRef; }

  setSession(token: string, onExpiredOrOptions?: SessionExpiredHandler | SessionOptions): this {
    if (!token || typeof token !== "string") throw new PixllerError("A non-empty session token is required.", "session_required");
    this.session.token = token;
    if (typeof onExpiredOrOptions === "function") this.session.onExpired = onExpiredOrOptions;
    else if (onExpiredOrOptions) {
      if (onExpiredOrOptions.onExpired) this.session.onExpired = onExpiredOrOptions.onExpired;
      if (onExpiredOrOptions.customerRef) this.session.customerRef = onExpiredOrOptions.customerRef;
    }
    this.notify();
    return this;
  }
  clearSession(): this { this.session.token = undefined; this.notify(); return this; }
  get hasSession() { return this.isSandboxSimulator || !!this.session.token; }

  setRewardsProvider(adapter: RewardsAdapter | null): this {
    if (adapter && typeof adapter.getBalance !== "function") throw new PixllerError("Rewards adapter must implement getBalance().", "invalid_config");
    if (adapter && typeof adapter.hold !== "function") throw new PixllerError("Rewards adapter must implement hold().", "invalid_config");
    this.adapter = adapter ?? undefined;
    this.notify();
    return this;
  }
  get hasRewardsAdapter() { return !!this.adapter; }

  /** Update the theme at runtime; every mounted store re-renders. */
  setTheme(theme: PixllerThemeInput): this { this.need(); this.local.push(theme); this.notify(); return this; }

  /* ------------------------------ events ---------------------------- */
  on(type: PixllerEventType | "*", cb: Listener): () => void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(cb); this.listeners.set(type, set);
    return () => set.delete(cb);
  }
  off(type: PixllerEventType | "*", cb: Listener) { this.listeners.get(type)?.delete(cb); }

  emit(type: PixllerEventType, data?: unknown) {
    const e: PixllerEvent = { type, data };
    const c = this.cfg;
    const safe = (fn?: () => void) => { try { fn?.(); } catch (err) { console.error("[Pixller] event handler threw:", err); } };
    this.listeners.get(type)?.forEach((cb) => safe(() => cb(e)));
    this.listeners.get("*")?.forEach((cb) => safe(() => cb(e)));
    if (!c) return;
    safe(() => c.onEvent?.(e));
    safe(() => {
      switch (type) {
        case "ready": c.onReady?.(); break;
        case "order.created": c.onOrderCreated?.(data as PixllerOrder); break;
        case "payment.succeeded": c.onPaymentSuccess?.(data); break;
        case "payment.failed": c.onPaymentFailed?.(data); break;
        case "voucher.issued": c.onCardIssued?.(data); break;
        case "error": c.onError?.(data as Error); break;
        case "close": c.onClose?.(); break;
      }
    });
  }

  /** @internal re-render hook for mounted UIs */
  subscribe(fn: () => void) { this.subs.add(fn); return () => { this.subs.delete(fn); }; }
  private notify() { this.subs.forEach((f) => f()); }

  /* ----------------------------- headless API ------------------------ */
  getCategories() { return this.get<Category[]>("/v1/catalog/categories").then((r) => asList<Category>(r)); }
  getBrands(params: { category?: string; q?: string } = {}) { return this.get<Brand[]>("/v1/catalog/brands", params).then((r) => asList<Brand>(r)); }
  getBrand(id: string) { return this.get<Brand>(`/v1/catalog/brands/${enc(id)}`); }
  search(query: string) { return this.getBrands({ q: query }); }

  async getQuote(req: QuoteRequest, signal?: AbortSignal): Promise<Quote> {
    if (!req.brandId) throw new PixllerError("brandId is required.", "invalid_config");
    if (!(req.denomination > 0)) throw new PixllerError("denomination must be greater than 0.", "invalid_config");
    if (!Number.isInteger(req.quantity) || req.quantity < 1) throw new PixllerError("quantity must be a whole number of at least 1.", "invalid_config");
    return this.send<Quote>("/v1/quotes", { method: "POST", body: req, signal });
  }

  async createOrder(input: CreateOrderInput, opts: { idempotencyKey?: string } = {}): Promise<PixllerOrder> {
    const order = await this.send<PixllerOrder>("/v1/orders", { method: "POST", body: input, idempotencyKey: opts.idempotencyKey ?? uuid() });
    this.emit("order.created", order);
    return order;
  }
  getOrder(id: string, signal?: AbortSignal) { return this.get<PixllerOrder>(`/v1/orders/${enc(id)}`, undefined, signal); }
  listOrders() { return this.get<PixllerOrder[]>("/v1/orders").then((r) => asList<PixllerOrder>(r)); }
  resend(orderId: string) { return this.send<{ sent?: boolean }>(`/v1/orders/${enc(orderId)}/resend`, { method: "POST", idempotencyKey: uuid() }); }

  startPayment(orderId: string) { return this.send<PaymentIntent>(`/v1/orders/${enc(orderId)}/pay`, { method: "POST", idempotencyKey: `${orderId}:pay` }); }

  async getPointsBalance(): Promise<PointsBalance> {
    if (this.adapter) return this.guard(() => this.adapter!.getBalance(this.session.customerRef));
    return this.get<PointsBalance>("/v1/me/points");
  }

  /**
   * Apply points to an order. With a RewardsAdapter the points are held on the host's system first
   * (two-phase hold); the hold is released again if the platform rejects it.
   */
  async redeemWithPoints(orderId: string, points: number): Promise<PixllerOrder> {
    if (!(points > 0)) throw new PixllerError("points must be greater than 0.", "invalid_config");
    if (!this.adapter) return this.send<PixllerOrder>(`/v1/orders/${enc(orderId)}/points`, { method: "POST", body: { points }, idempotencyKey: `${orderId}:points` });
    const idem = `${orderId}:hold`;
    const { holdId } = await this.guard(() => this.adapter!.hold(this.session.customerRef, points, orderId, idem));
    try {
      return await this.send<PixllerOrder>(`/v1/orders/${enc(orderId)}/points`, { method: "POST", body: { points, holdId }, idempotencyKey: idem });
    } catch (e) {
      try { await this.adapter.release?.(holdId); } catch { /* reconciliation job will flag it */ }
      throw e;
    }
  }

  listCards() { return this.get<Voucher[]>("/v1/me/vouchers").then((r) => asList<Voucher>(r)); }
  revealCode(voucherId: string) { return this.send<RevealedCode>(`/v1/me/vouchers/${enc(voucherId)}/reveal`, { method: "POST" }); }
  getBalance(voucherId: string) { return this.get<{ balance: number; currency?: string }>(`/v1/me/vouchers/${enc(voucherId)}/balance`); }

  /** Poll an order until it reaches one of `until` (default: a terminal state). */
  async waitForOrder(orderId: string, o: { until?: OrderStatus[]; timeoutMs?: number; signal?: AbortSignal; onUpdate?: (o: PixllerOrder) => void } = {}): Promise<PixllerOrder> {
    const until = o.until ?? TERMINAL;
    const deadline = Date.now() + (o.timeoutMs ?? 90_000);
    let wait = 800, last: PixllerOrder | undefined;
    while (Date.now() < deadline) {
      last = await this.getOrder(orderId, o.signal);
      o.onUpdate?.(last);
      if (until.includes(last.status)) return last;
      await sleep(wait, o.signal);
      wait = Math.min(wait * 1.4, 3000);
    }
    throw new PixllerError("Still processing. Check My cards in a moment.", "timeout", 0, last);
  }

  /** @internal sandbox gateway result */
  _sandboxSettle(orderId: string, result: "success" | "failure") {
    return this.send<PixllerOrder>(`/v1/orders/${enc(orderId)}/sandbox-settle`, { method: "POST", body: { result } });
  }

  /* ------------------------------- UI -------------------------------- */
  async mount(target: string | Element, options: MountOptions = {}): Promise<MountHandle> {
    this.need();
    if (!isBrowser()) throw new PixllerError("mount() can only run in a browser.", "invalid_config");
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) throw new PixllerError(`Mount target not found: ${String(target)}`, "invalid_config");
    const { mountStore } = await import("../ui/mount");
    const handle = mountStore(this, el, { ...options, overlay: false, onUnmount: (h) => this.mounts.delete(h) });
    this.mounts.add(handle);
    return handle;
  }

  /** Drop-in: open the full store. With a `target` it mounts inline, otherwise as a full-screen overlay. */
  async open(options: OpenOptions = {}): Promise<MountHandle> {
    this.need();
    if (options.target) return this.mount(options.target, options);
    if (!isBrowser()) throw new PixllerError("open() can only run in a browser.", "invalid_config");
    const { mountStore } = await import("../ui/mount");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const handle = mountStore(this, host, { ...options, overlay: true, onUnmount: (h) => { this.mounts.delete(h); host.remove(); } });
    this.mounts.add(handle);
    this.emit("open");
    return handle;
  }

  close() {
    [...this.mounts].forEach((m) => m.unmount());
    this.mounts.clear();
  }

  /** @internal */
  _closed() { this.emit("close"); }

  /* ----------------------------- internals --------------------------- */
  private need(): PixllerConfig {
    if (!this.cfg) throw new PixllerError("Call PixllerGift.init() first.", "not_initialised");
    return this.cfg;
  }
  private get<T>(path: string, query?: Record<string, string | undefined>, signal?: AbortSignal) { return this.send<T>(path, { query, signal }); }

  private async send<T>(path: string, o: Parameters<Transport["request"]>[1] = {}): Promise<T> {
    this.need();
    try { return await this.transport!.request<T>(path, o); }
    catch (e) {
      const err = toError(e);
      if ((e as Error)?.name !== "AbortError") this.emit("error", err);
      throw err;
    }
  }
  private async guard<T>(fn: () => Promise<T>): Promise<T> {
    try { return await fn(); }
    catch (e) { const err = toError(e); this.emit("error", err); throw err; }
  }
  private async loadRemoteTheme() {
    try { this.remote = await this.transport!.request<PixllerThemeInput>("/v1/theme"); this.notify(); } catch { /* optional */ }
  }
}

const enc = encodeURIComponent;
