import { PixllerError } from "./errors";
import type { Brand, Category, PixllerOrder, Quote, Voucher } from "./types";
import type { RequestOptions, Transport } from "./transport";
import { sleep, uuid } from "./util";

/**
 * Offline sandbox simulator. Implements the same /v1 routes the SDK uses against the real
 * platform so a client can build and demo an integration with no backend.
 */
const RATE = 4; // points per rupee
const logo = (name: string, bg: string) =>
  "data:image/svg+xml;utf8," + encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 160'><rect width='160' height='160' fill='${bg}'/>` +
    `<text x='80' y='98' font-family='Arial,sans-serif' font-size='64' font-weight='700' fill='white' text-anchor='middle'>${name[0]}</text></svg>`);

const CATEGORIES: Category[] = [
  { id: "shopping", name: "Shopping" }, { id: "food", name: "Food & Dining" },
  { id: "entertainment", name: "Entertainment" }, { id: "gaming", name: "Gaming" },
  { id: "travel", name: "Travel" }, { id: "wellness", name: "Wellness" },
];

const b = (id: string, name: string, categoryId: string, bg: string, description: string, denominations: number[], extra: Partial<Brand> = {}): Brand => ({
  id, name, categoryId, description, denominations, logoUrl: logo(name, bg), usage: "both", validityDays: 365,
  terms: "Valid for one year from the date of purchase. Cannot be exchanged for cash. Balance is non-refundable.",
  redemptionSteps: ["Open the brand's app or website.", "Choose the gift card option at checkout.", "Enter the code and PIN shown here."],
  ...extra,
});

const BRANDS: Brand[] = [
  b("amazon", "Amazon", "shopping", "#232f3e", "Millions of products, delivered.", [500, 1000, 2000, 5000], { featured: true, range: { min: 200, max: 10000, step: 100 }, badge: "2% off" }),
  b("flipkart", "Flipkart", "shopping", "#2874f0", "Everything from fashion to electronics.", [500, 1000, 2000], { featured: true }),
  b("myntra", "Myntra", "shopping", "#e8336d", "Fashion and lifestyle.", [500, 1000, 2500]),
  b("swiggy", "Swiggy", "food", "#fc8019", "Food and groceries in minutes.", [250, 500, 1000], { featured: true, badge: "3% off" }),
  b("dominos", "Domino's", "food", "#0b6ab0", "Fresh, hot pizza.", [250, 500, 1000]),
  b("starbucks", "Starbucks", "food", "#00704a", "Coffee, your way.", [300, 500, 1000]),
  b("spotify", "Spotify", "entertainment", "#1db954", "Music and podcasts for every moment.", [199, 399, 1189], { usage: "online" }),
  b("netflix", "Netflix", "entertainment", "#b20710", "Films and series you'll love.", [500, 1000, 2000], { usage: "online" }),
  b("bookmyshow", "BookMyShow", "entertainment", "#c4242b", "Movies, concerts and events.", [250, 500, 1000]),
  b("playstation", "PlayStation", "gaming", "#003791", "Games and digital content.", [1000, 2000, 3000], { usage: "online" }),
  b("steam", "Steam", "gaming", "#1b2838", "Your next favourite game.", [500, 1000, 2000], { usage: "online" }),
  b("uber", "Uber", "travel", "#111111", "Get where you need to go.", [500, 1000, 2000]),
  b("makemytrip", "MakeMyTrip", "travel", "#e03d3d", "Flights, hotels and holidays.", [1000, 2500, 5000], { featured: true }),
  b("cultfit", "Cult.fit", "wellness", "#ff2f6d", "Fitness and mindfulness.", [500, 1000, 3000]),
];

interface MockOrder extends PixllerOrder { customerRef: string; paidAt?: number; voucherIds: string[]; faceUnit: number }

export class MockTransport implements Transport {
  private orders = new Map<string, MockOrder>();
  private vouchers = new Map<string, Voucher & { code: string; pin: string }>();
  private idem = new Map<string, MockOrder>();
  private points = 50_000;
  private latency = 220;

  async request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    await sleep(this.latency, opts.signal);
    const method = opts.method ?? "GET";
    const m = (re: RegExp) => path.match(re);
    let r: RegExpMatchArray | null;

    if (method === "GET" && path === "/v1/catalog/categories") return CATEGORIES as T;
    if (method === "GET" && path === "/v1/catalog/brands") {
      const q = String(opts.query?.q ?? "").toLowerCase();
      const cat = opts.query?.category;
      return BRANDS.filter((x) => (!q || x.name.toLowerCase().includes(q)) && (!cat || x.categoryId === cat)) as T;
    }
    if (method === "GET" && (r = m(/^\/v1\/catalog\/brands\/([^/]+)$/))) return this.brand(decodeURIComponent(r[1])) as T;
    if (method === "GET" && path === "/v1/theme") throw new PixllerError("No remote theme in sandbox.", "not_found", 404);
    if (method === "POST" && path === "/v1/quotes") return this.quote(opts.body as never) as T;
    if (method === "GET" && path === "/v1/me/points") return { points: this.points, asOf: new Date().toISOString() } as T;
    if (method === "POST" && path === "/v1/orders") return this.create(opts) as T;
    if (method === "GET" && path === "/v1/orders") return [...this.orders.values()].map((o) => this.view(o)).reverse() as T;
    if ((r = m(/^\/v1\/orders\/([^/]+)$/)) && method === "GET") return this.view(this.order(r[1])) as T;
    if ((r = m(/^\/v1\/orders\/([^/]+)\/points$/)) && method === "POST") return this.redeem(r[1], opts.body as { points: number }) as T;
    if ((r = m(/^\/v1\/orders\/([^/]+)\/pay$/)) && method === "POST") {
      const o = this.order(r[1]);
      return { paymentId: "pay_" + o.id, status: "requires_action", checkoutUrl: `sandbox://pay/${o.id}`, amount: o.cashAmount } as T;
    }
    if ((r = m(/^\/v1\/orders\/([^/]+)\/sandbox-settle$/)) && method === "POST") {
      const o = this.order(r[1]);
      if ((opts.body as { result: string }).result === "success") { o.status = "paid"; o.paidAt = Date.now(); }
      else { o.status = "failed"; o.failureReason = "Payment was declined."; this.points += o.pointsUsed; }
      return this.view(o) as T;
    }
    if ((r = m(/^\/v1\/orders\/([^/]+)\/resend$/)) && method === "POST") { this.order(r[1]); return { sent: true } as T; }
    if (method === "GET" && path === "/v1/me/vouchers") {
      for (const o of this.orders.values()) this.view(o);
      return [...this.vouchers.values()].map(({ code: _c, pin: _p, ...v }) => v).reverse() as T;
    }
    if ((r = m(/^\/v1\/me\/vouchers\/([^/]+)\/reveal$/)) && method === "POST") {
      const v = this.vouchers.get(r[1]); if (!v) throw new PixllerError("Voucher not found.", "not_found", 404);
      return { code: v.code, pin: v.pin } as T;
    }
    if ((r = m(/^\/v1\/me\/vouchers\/([^/]+)\/balance$/)) && method === "GET") {
      const v = this.vouchers.get(r[1]); if (!v) throw new PixllerError("Voucher not found.", "not_found", 404);
      return { balance: v.faceValue, currency: "INR" } as T;
    }
    throw new PixllerError(`Sandbox: unsupported route ${method} ${path}`, "not_found", 404);
  }

  private brand(id: string) {
    const x = BRANDS.find((v) => v.id === id);
    if (!x) throw new PixllerError("Brand not found.", "not_found", 404);
    return x;
  }

  private quote(q: { brandId: string; denomination: number; quantity: number; payWith: string; pointsToUse?: number }): Quote {
    const brand = this.brand(q.brandId);
    const qty = Math.max(1, Math.min(brand.maxQuantity ?? 10, Math.floor(q.quantity || 1)));
    const okFixed = brand.denominations.includes(q.denomination);
    const okRange = brand.range && q.denomination >= brand.range.min && q.denomination <= brand.range.max;
    if (!okFixed && !okRange) throw new PixllerError("That amount is not available for this brand.", "unknown", 422);
    const face = q.denomination * qty;
    let pts = 0;
    if (q.payWith === "points") pts = face * RATE;
    if (q.payWith === "mixed") pts = Math.min(Math.floor((q.pointsToUse ?? 0) / RATE) * RATE, face * RATE);
    if (pts > this.points) throw new PixllerError("You don't have enough points for this order.", "insufficient_points", 422);
    return { quoteId: uuid(), faceValue: face, pointsRequired: pts, cashAmount: face - pts / RATE, fees: 0, currency: "INR", expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };
  }

  private create(opts: RequestOptions): PixllerOrder {
    if (opts.idempotencyKey && this.idem.has(opts.idempotencyKey)) return this.view(this.idem.get(opts.idempotencyKey)!);
    const body = opts.body as { brandId: string; denomination: number; quantity: number; payWith: string; pointsToUse?: number; pointsSource?: string };
    const q = this.quote(body);
    const brand = this.brand(body.brandId);
    const o: MockOrder = {
      id: "ord_" + uuid().slice(0, 8), status: "payment_pending", brandId: brand.id, brandName: brand.name,
      faceValue: q.faceValue, quantity: body.quantity, faceUnit: body.denomination, totalAmount: q.faceValue,
      cashAmount: q.cashAmount, pointsUsed: body.pointsSource === "adapter" ? 0 : q.pointsRequired,
      createdAt: new Date().toISOString(), customerRef: "me", voucherIds: [],
    };
    if (body.pointsSource !== "adapter") this.points -= q.pointsRequired;
    if (q.cashAmount === 0 && body.pointsSource !== "adapter") { o.status = "paid"; o.paidAt = Date.now(); }
    this.orders.set(o.id, o);
    if (opts.idempotencyKey) this.idem.set(opts.idempotencyKey, o);
    return this.view(o);
  }

  private redeem(id: string, body: { points: number }) {
    const o = this.order(id);
    if (body.points > this.points) throw new PixllerError("You don't have enough points for this order.", "insufficient_points", 422);
    this.points -= body.points; o.pointsUsed = body.points;
    if (!o.cashAmount) { o.status = "paid"; o.paidAt = Date.now(); }
    return this.view(o);
  }

  private order(id: string) {
    const o = this.orders.get(id);
    if (!o) throw new PixllerError("Order not found.", "not_found", 404);
    return o;
  }

  /** Orders move paid → issuing → issued by elapsed time, like a real supplier call. */
  private view(o: MockOrder): PixllerOrder {
    if (o.status === "paid") o.status = "issuing";
    if (o.status === "issuing" && o.paidAt && Date.now() - o.paidAt > 1400) {
      o.status = "issued";
      const brand = this.brand(o.brandId!);
      for (let i = 0; i < (o.quantity ?? 1); i++) {
        const id = "vch_" + uuid().slice(0, 8);
        const seg = () => Math.random().toString(36).slice(2, 6).toUpperCase();
        this.vouchers.set(id, {
          id, orderId: o.id, brandId: brand.id, brandName: brand.name, logoUrl: brand.logoUrl, faceValue: o.faceUnit,
          maskedCode: "••••-••••-" + seg(), hasPin: true, status: "active", balanceSupported: true,
          issuedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + (brand.validityDays ?? 365) * 864e5).toISOString(),
          code: `PXL-${seg()}-${seg()}-${seg()}`, pin: String(Math.floor(1000 + Math.random() * 9000)),
        });
        o.voucherIds.push(id);
      }
    }
    const { customerRef: _a, paidAt: _b, voucherIds: _c, faceUnit: _d, ...pub } = o;
    return pub;
  }
}
