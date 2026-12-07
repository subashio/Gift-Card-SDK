export type PixllerErrorCode =
  | "invalid_config" | "not_initialised" | "session_required" | "session_expired"
  | "network_error" | "timeout" | "insufficient_points" | "supplier_unavailable"
  | "quote_expired" | "payment_failed" | "order_failed" | "not_found" | "unknown";

export class PixllerError extends Error {
  readonly code: PixllerErrorCode | (string & {});
  readonly status: number;
  readonly details?: unknown;
  constructor(message: string, code: PixllerError["code"] = "unknown", status = 0, details?: unknown) {
    super(message);
    this.name = "PixllerError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const toError = (e: unknown): PixllerError =>
  e instanceof PixllerError ? e : new PixllerError(e instanceof Error ? e.message : String(e));
