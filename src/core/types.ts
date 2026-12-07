export type Environment = "sandbox" | "production";
export type PayWith = "cash" | "points" | "mixed";
export type OrderStatus =
  | "created" | "payment_pending" | "paid" | "issuing"
  | "issued" | "failed" | "refunded" | "expired";

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends (infer U)[] ? U[] : T[K] extends object ? DeepPartial<T[K]> : T[K];
};

/* ------------------------------ Theme ------------------------------ */
export interface ThemeColors {
  primary: string; secondary: string; background: string; surface: string;
  text: string; muted: string; border: string; accent: string;
}

export interface PixllerTheme {
  brand: { name: string; logoUrl?: string };
  /** "auto" follows the visitor's OS setting. */
  mode: "light" | "dark" | "auto";
  colors: ThemeColors;
  /** Optional overrides used when the resolved mode is dark. */
  darkColors?: Partial<ThemeColors>;
  typography: { fontFamily: string; headingWeight: number; bodyWeight: number };
  shape: { radius: "none" | "small" | "medium" | "large" | "pill" };
  components: {
    button: "solid" | "outline" | "soft";
    brandCard: "image-first" | "compact" | "list";
    brandGridColumns: 2 | 3 | 4 | 5;
    checkout: "bottom-sheet" | "full-page";
  };
  content: {
    heroTitle: string; heroSubtitle: string; heroImage?: string;
    featuredBrandIds: string[]; categoryOrder: string[];
    showHero: boolean;
    legalLinks: { label: string; href: string }[];
    /** Hide the "Powered by Pixller" mark (paid white-label tier). */
    hideBranding: boolean;
  };
  behavior: {
    showPoints: boolean; showCash: boolean; showHistory: boolean; showGifting: boolean;
    defaultSort: "popular" | "alphabetical" | "newest";
    defaultDenomination?: number;
  };
}
export type PixllerThemeInput = DeepPartial<PixllerTheme>;

/* ----------------------------- Catalogue ---------------------------- */
export interface Category { id: string; name: string; slug?: string; icon?: string }

export interface Brand {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  logoUrl?: string;
  /** Fixed denominations in rupees. */
  denominations: number[];
  /** Optional custom-amount range in rupees. */
  range?: { min: number; max: number; step?: number };
  maxQuantity?: number;
  paymentModes?: PayWith[];
  featured?: boolean;
  createdAt?: string;
  terms?: string;
  redemptionSteps?: string[];
  validityDays?: number;
  usage?: "online" | "in-store" | "both";
  /** Display only, e.g. "5% off". */
  badge?: string;
}

/* ------------------------------ Pricing ----------------------------- */
export interface QuoteRequest {
  brandId: string;
  denomination: number;
  quantity: number;
  payWith: PayWith;
  /** Mixed payment: points the customer wants to apply (server caps it). */
  pointsToUse?: number;
}

export interface Quote {
  quoteId?: string;
  /** Total face value for the requested quantity, in rupees. */
  faceValue: number;
  cashAmount: number;
  pointsRequired: number;
  fees: number;
  currency: "INR";
  expiresAt?: string;
  offers?: { id: string; label: string }[];
}

/* ------------------------------- Orders ----------------------------- */
export interface Recipient { name?: string; email?: string; phone?: string; message?: string; sendAt?: string }

export interface CreateOrderInput extends QuoteRequest {
  quoteId?: string;
  recipient?: Recipient;
  /** "adapter" when points are debited through the host app's RewardsAdapter. */
  pointsSource?: "server" | "adapter";
}

export interface PixllerOrder {
  id: string;
  status: OrderStatus;
  brandId?: string;
  brandName?: string;
  faceValue?: number;
  quantity?: number;
  totalAmount: number;
  cashAmount?: number;
  pointsUsed: number;
  createdAt: string;
  failureReason?: string;
}

export interface PaymentIntent {
  paymentId?: string;
  status?: "requires_action" | "succeeded" | "failed";
  /** Gateway checkout page. `sandbox://` is handled by the built-in sandbox gateway. */
  checkoutUrl?: string;
  amount?: number;
}

export interface Voucher {
  id: string;
  orderId: string;
  brandId?: string;
  brandName: string;
  logoUrl?: string;
  faceValue: number;
  maskedCode?: string;
  hasPin?: boolean;
  expiresAt?: string;
  status?: "active" | "redeemed" | "expired";
  balanceSupported?: boolean;
  issuedAt?: string;
}

export interface RevealedCode { code: string; pin?: string }
export interface PointsBalance { points: number; asOf?: string }

/* -------------------------- Rewards (pattern B) ---------------------- */
export interface RewardsAdapter {
  getBalance(customerRef?: string): Promise<PointsBalance>;
  hold(customerRef: string | undefined, points: number, orderId: string, idemKey: string): Promise<{ holdId: string }>;
  confirm?(holdId: string): Promise<unknown>;
  release?(holdId: string): Promise<unknown>;
}

/* ------------------------------- Events ----------------------------- */
export type PixllerEventType =
  | "ready" | "open" | "close" | "error"
  | "order.created" | "payment.succeeded" | "payment.failed" | "voucher.issued";

export interface PixllerEvent { type: PixllerEventType; data?: unknown }

/* ------------------------------- Config ----------------------------- */
export type SessionExpiredHandler = () => string | void | Promise<string | void>;

export interface PixllerConfig {
  tenantId: string;
  environment?: Environment;
  /** Required unless running on the built-in sandbox simulator. */
  apiBaseUrl?: string;
  /** Force the offline sandbox simulator on/off. Default: on for sandbox without apiBaseUrl. */
  mock?: boolean;
  theme?: PixllerThemeInput;
  /** "en" (default) or "hi"; any other tag falls back to English unless `messages` are supplied. */
  locale?: string;
  messages?: Record<string, string>;
  /** Fetch GET /v1/theme at start and merge it under the local theme. Default false. */
  remoteTheme?: boolean;
  /** How the gateway page opens. Default "iframe". */
  checkoutMode?: "iframe" | "redirect";
  requestTimeoutMs?: number;
  onReady?: () => void;
  onOrderCreated?: (order: PixllerOrder) => void;
  onPaymentSuccess?: (data: unknown) => void;
  onPaymentFailed?: (data: unknown) => void;
  onCardIssued?: (voucher: unknown) => void;
  onError?: (error: Error) => void;
  onClose?: () => void;
  onEvent?: (event: PixllerEvent) => void;
}

export interface SessionOptions { onExpired?: SessionExpiredHandler; customerRef?: string }

export interface MountOptions { screen?: "store" | "cards" | "orders"; theme?: PixllerThemeInput }
export interface OpenOptions extends MountOptions { target?: string | Element }
export interface MountHandle { unmount(): void; element: HTMLElement }
