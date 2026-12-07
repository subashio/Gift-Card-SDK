// Headless end-to-end check of the built package: simulator flow + real HTTP transport (401 refresh, idempotency, errors).
import http from "node:http";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import PixllerGift, { PixllerClient, PixllerError, mergeTheme } from "../dist/index.js";

const require = createRequire(import.meta.url);
const cjs = require("../dist/index.cjs");
assert.ok(cjs.PixllerClient && cjs.default, "CJS build exports");

let passed = 0;
const ok = (name) => { passed++; console.log("  ✓", name); };

// ---------- config validation ----------
assert.throws(() => new PixllerClient().init({}), /tenantId/); ok("init requires tenantId");
assert.throws(() => new PixllerClient().init({ tenantId: "a", environment: "production" }), /apiBaseUrl/); ok("production requires apiBaseUrl");
assert.throws(() => new PixllerClient().init({ tenantId: "a", environment: "production", apiBaseUrl: "http://x.com" }), /https/); ok("production requires https");
await assert.rejects(new PixllerClient().getBrands(), (e) => e.code === "not_initialised"); ok("calls before init fail clearly");
assert.equal(mergeTheme({ colors: { primary: "#f00", accent: undefined } }).colors.accent, "#eeebff"); ok("theme merge ignores undefined");

// ---------- simulator: full purchase ----------
const c = new PixllerClient();
const events = [];
c.init({ tenantId: "abc-bank", environment: "sandbox", onEvent: (e) => events.push(e.type) });
const brands = await c.getBrands();
assert.ok(brands.length >= 10); ok("catalogue loads (" + brands.length + " brands)");
assert.ok((await c.search("amaz")).some((b) => b.id === "amazon")); ok("search");
const q = await c.getQuote({ brandId: "amazon", denomination: 1000, quantity: 2, payWith: "cash" });
assert.equal(q.cashAmount, 2000); ok("cash quote");
const mq = await c.getQuote({ brandId: "amazon", denomination: 1000, quantity: 1, payWith: "mixed", pointsToUse: 2000 });
assert.equal(mq.cashAmount, 500); assert.equal(mq.pointsRequired, 2000); ok("mixed quote");
await assert.rejects(c.getQuote({ brandId: "amazon", denomination: 1, quantity: 1, payWith: "cash" })); ok("invalid denomination rejected");
await assert.rejects(c.getQuote({ brandId: "amazon", denomination: 100, quantity: 0, payWith: "cash" }), /quantity/); ok("invalid quantity rejected");

const order = await c.createOrder({ brandId: "swiggy", denomination: 500, quantity: 1, payWith: "cash" }, { idempotencyKey: "k1" });
const again = await c.createOrder({ brandId: "swiggy", denomination: 500, quantity: 1, payWith: "cash" }, { idempotencyKey: "k1" });
assert.equal(order.id, again.id); ok("createOrder is idempotent");
const pay = await c.startPayment(order.id);
assert.ok(pay.checkoutUrl.startsWith("sandbox://")); ok("startPayment");
await c._sandboxSettle(order.id, "success");
const done = await c.waitForOrder(order.id);
assert.equal(done.status, "issued"); ok("order reaches issued");
const cards = (await c.listCards()).filter((v) => v.orderId === order.id);
assert.equal(cards.length, 1);
const code = await c.revealCode(cards[0].id);
assert.match(code.code, /^PXL-/); ok("voucher reveal");
assert.equal((await c.getBalance(cards[0].id)).balance, 500); ok("voucher balance");

const before = (await c.getPointsBalance()).points;
const po = await c.createOrder({ brandId: "uber", denomination: 500, quantity: 1, payWith: "points" });
assert.equal((await c.getPointsBalance()).points, before - 2000);
assert.equal((await c.waitForOrder(po.id)).status, "issued"); ok("points-only redemption");

const fo = await c.createOrder({ brandId: "uber", denomination: 500, quantity: 1, payWith: "cash" });
await c.startPayment(fo.id); await c._sandboxSettle(fo.id, "failure");
assert.equal((await c.waitForOrder(fo.id)).status, "failed"); ok("failed payment ends in failed");
assert.ok(events.includes("order.created")); ok("events emitted");

// adapter (pattern B): hold -> redeem; release on rejection
const holds = [];
const a = new PixllerClient().init({ tenantId: "t", environment: "sandbox" });
a.setRewardsProvider({ getBalance: async () => ({ points: 99 }), hold: async (_r, p, o, k) => { holds.push([p, o, k]); return { holdId: "h1" }; }, release: async (h) => holds.push(["release", h]) });
assert.equal((await a.getPointsBalance()).points, 99);
const ao = await a.createOrder({ brandId: "uber", denomination: 500, quantity: 1, payWith: "points", pointsSource: "adapter" });
await a.redeemWithPoints(ao.id, 2000);
assert.equal(holds[0][0], 2000); assert.equal(holds[0][2], ao.id + ":hold"); ok("rewards adapter hold flow");
assert.throws(() => a.setRewardsProvider({}), /getBalance/); ok("adapter validated");

// ---------- real HTTP transport ----------
let hits = 0, seenHeaders;
const server = http.createServer((req, res) => {
  seenHeaders = req.headers;
  res.setHeader("content-type", "application/json");
  if (req.url === "/v1/catalog/brands") {
    hits++;
    if (req.headers.authorization !== "Bearer fresh") { res.statusCode = 401; return res.end(JSON.stringify({ code: "session_expired", message: "expired" })); }
    return res.end(JSON.stringify({ items: [{ id: "x", name: "X", description: "", categoryId: "c", denominations: [100] }] }));
  }
  if (req.url === "/v1/quotes") { res.statusCode = 422; return res.end(JSON.stringify({ error: { code: "insufficient_points", message: "no" } })); }
  if (req.url === "/v1/catalog/categories") { res.statusCode = 503; hits++; return res.end("{}"); }
  res.statusCode = 404; res.end("{}");
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const h = new PixllerClient().init({ tenantId: "pqr", environment: "sandbox", apiBaseUrl: base, mock: false });
await assert.rejects(h.getBrands(), (e) => e.code === "session_required"); ok("no session -> session_required");
let refreshes = 0;
h.setSession("stale", async () => { refreshes++; return "fresh"; });
const list = await Promise.all([h.getBrands(), h.getBrands()]);
assert.equal(list[0][0].id, "x"); assert.equal(refreshes, 1); ok("401 -> onExpired -> retry (shared refresh, {items} list unwrapped)");
assert.equal(seenHeaders["x-pixller-tenant"], "pqr"); ok("tenant header sent");
await assert.rejects(h.getQuote({ brandId: "x", denomination: 100, quantity: 1, payWith: "points" }), (e) => e instanceof PixllerError && e.code === "insufficient_points" && e.status === 422); ok("error codes surfaced");
hits = 0;
await assert.rejects(h.getCategories(), (e) => e.status === 503); assert.equal(hits, 3); ok("GET retries 5xx");
server.close();

console.log(`\n${passed} checks passed`);
