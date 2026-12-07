import { PixllerError } from "./errors";
import { sleep } from "./util";

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
}
export interface Transport { request<T>(path: string, opts?: RequestOptions): Promise<T> }

export class SessionStore {
  token?: string;
  customerRef?: string;
  onExpired?: () => string | void | Promise<string | void>;
  private inflight?: Promise<string>;

  /** Ask the host app for a fresh token. Concurrent callers share one request. */
  refresh(): Promise<string> {
    if (!this.onExpired) return Promise.reject(new PixllerError("Session expired and no onExpired handler was provided.", "session_expired", 401));
    this.inflight ??= (async () => {
      try {
        const old = this.token;
        const next = await this.onExpired!();
        if (typeof next === "string" && next) this.token = next;
        if (!this.token || this.token === old) throw new PixllerError("The host app did not supply a new session token.", "session_expired", 401);
        return this.token;
      } finally { this.inflight = undefined; }
    })();
    return this.inflight;
  }
}

interface HttpOptions {
  baseUrl: string; tenantId: string; locale: string; timeoutMs: number; sdkVersion: string; session: SessionStore;
}

export class HttpTransport implements Transport {
  constructor(private o: HttpOptions) {}

  async request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    if (!this.o.session.token) {
      throw new PixllerError("No customer session. Call setSession() with a token from your backend.", "session_required", 401);
    }
    const method = opts.method ?? "GET";
    const attempts = method === "GET" ? 3 : 1;
    let refreshed = false;
    let lastErr: unknown;
    for (let i = 0; i < attempts; i++) {
      const used: string | undefined = this.o.session.token;
      try {
        return await this.once<T>(path, opts);
      } catch (e) {
        lastErr = e;
        const err = e as PixllerError;
        if (err.status === 401 && !refreshed && this.o.session.onExpired) {
          refreshed = true; i--;
          // another in-flight request may already have swapped the token
          if (this.o.session.token === used) await this.o.session.refresh();
          continue;
        }
        const retryable = err.code === "network_error" || err.code === "timeout" || (err.status >= 500 && err.status < 600);
        if (!retryable || i === attempts - 1 || opts.signal?.aborted) throw e;
        await sleep(300 * 2 ** i, opts.signal);
      }
    }
    throw lastErr;
  }

  private async once<T>(path: string, opts: RequestOptions): Promise<T> {
    const url = new URL(this.o.baseUrl + path);
    for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort("timeout"), this.o.timeoutMs);
    opts.signal?.addEventListener("abort", () => ctrl.abort(), { once: true });
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${this.o.session.token}`,
      "X-Pixller-Tenant": this.o.tenantId,
      "X-Pixller-SDK": `web/${this.o.sdkVersion}`,
      "Accept-Language": this.o.locale,
    };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;
    let res: Response;
    try {
      res = await fetch(url, { method: opts.method ?? "GET", headers, signal: ctrl.signal, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      if (ctrl.signal.aborted) throw new PixllerError("The request timed out.", "timeout");
      throw new PixllerError("Could not reach Pixller. Check your connection.", "network_error", 0, e);
    } finally { clearTimeout(timer); }

    const text = await res.text();
    let json: unknown;
    try { json = text ? JSON.parse(text) : undefined; } catch { json = undefined; }
    if (!res.ok) {
      const b = (json ?? {}) as { message?: string; code?: string; error?: { message?: string; code?: string } };
      const code = b.code ?? b.error?.code ?? (res.status === 401 ? "session_expired" : res.status === 404 ? "not_found" : "unknown");
      throw new PixllerError(b.message ?? b.error?.message ?? `Request failed (${res.status})`, code, res.status, json);
    }
    return json as T;
  }
}
