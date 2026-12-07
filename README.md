# @pixller/web-sdk

White-label gift card store for the Pixller multi-tenant platform. One package, three ways in:

| Client | Stack | Integration |
|---|---|---|
| ABC Bank | React | `import { PixllerStore } from "@pixller/web-sdk/react"` |
| XYZ Fintech | Next.js | same component, SSR-safe, no `dynamic()` needed |
| PQR Rewards | Plain HTML | one `<script>` tag |

The store renders inside a **Shadow DOM**, so the host site's CSS cannot break it. React is bundled privately: clients install nothing else.
Runnable versions of all three are in [examples/](examples/).

## Quick start

```html
<div id="store"></div>
<script src="https://cdn.jsdelivr.net/npm/@pixller/web-sdk"></script>
<script>
  PixllerGift.init({ tenantId: "pqr-rewards", environment: "sandbox" });
  PixllerGift.mount("#store");
</script>
```

```tsx
// React / Next.js
import { PixllerStore } from "@pixller/web-sdk/react";
<PixllerStore config={{ tenantId: "abc-bank", environment: "production", apiBaseUrl: "https://api.pixller.example" }}
              sessionToken={token} onSessionExpired={() => fetch("/api/pixller-session").then(r => r.text())} />
```

```ts
// any bundler
import PixllerGift from "@pixller/web-sdk";
PixllerGift.init({ tenantId, environment: "production", apiBaseUrl });
PixllerGift.setSession(token, async () => (await fetch("/api/session")).text());   // 2nd arg: called on expiry
PixllerGift.open({ screen: "store" });                                              // full-screen drop-in
```

**Sandbox simulator.** `environment: "sandbox"` with no `apiBaseUrl` runs a built-in offline backend (catalogue, quotes, orders, sandbox gateway, vouchers, 50,000 test points) so you can build and demo with no server and no token. Production always needs `apiBaseUrl` (https) and a session token.

## Authentication
The SDK never holds a secret. Your backend calls `POST /v1/sessions` with the server key and a customer reference, then passes the short-lived token to `setSession`. On a 401 the SDK calls your `onExpired` handler once, swaps in the new token and retries; concurrent requests share one refresh.

## Three integration depths
- **Drop-in**: `open({ screen })` (overlay) or `mount(target)` (inline).
- **Component**: `<PixllerStore screen="cards" />`; mount several, e.g. a "My cards" page.
- **Headless**: every method below, build your own UI.

| Capability | Methods |
|---|---|
| Catalogue | `getCategories` `getBrands` `getBrand(id)` `search(q)` |
| Pricing | `getQuote({ brandId, denomination, quantity, payWith, pointsToUse? })` |
| Orders | `createOrder` `getOrder` `listOrders` `resend` `waitForOrder` |
| Payments | `startPayment(orderId)` |
| Rewards | `getPointsBalance` `redeemWithPoints(orderId, points)` `setRewardsProvider(adapter)` |
| My cards | `listCards` `revealCode` `getBalance` |
| Events | `on("order.created" \| "payment.succeeded" \| "payment.failed" \| "voucher.issued" \| "error" \| "open" \| "close")`, or `onOrderCreated`, `onPaymentSuccess`, `onCardIssued`, `onError`, `onClose` in `init` |

`payWith` is `"cash" | "points" | "mixed"`. In the UI, mixed shows a slider for how many points to apply. All writes carry an `Idempotency-Key`; every error is a `PixllerError` with a stable `code` (`insufficient_points`, `supplier_unavailable`, `quote_expired`, `session_required`, `network_error`, `timeout` …).

## Rewards patterns
- **A / C / D**: handled server-side; the SDK just sends `pointsToUse`.
- **B (SDK adapter)**: implement `{ getBalance, hold, confirm?, release? }` and call `setRewardsProvider`. The SDK holds points on your system, attaches the `holdId` to the order, and releases the hold if the platform rejects it.

## White-label theming
`theme` is deep-merged over safe defaults, so a missing token never breaks a screen. Change it live with `PixllerGift.setTheme({...})`, or set `remoteTheme: true` to merge `GET /v1/theme` under your local overrides.

```ts
theme: {
  brand: { name, logoUrl }, mode: "light" | "dark" | "auto", darkColors: { … },
  colors: { primary, secondary, background, surface, text, muted, border, accent },
  typography: { fontFamily, headingWeight }, shape: { radius: "none|small|medium|large|pill" },
  components: { button: "solid|outline|soft", brandCard: "image-first|compact|list", brandGridColumns: 2-5, checkout: "bottom-sheet|full-page" },
  content: { heroTitle, heroSubtitle, heroImage, showHero, featuredBrandIds, categoryOrder, legalLinks, hideBranding },
  behavior: { showPoints, showCash, showHistory, showGifting, defaultSort, defaultDenomination },
}
```
Text colour on buttons is chosen automatically for contrast. `locale: "en" | "hi"`, plus `messages: { key: "override" }` for any string.

## Build & test
```bash
npm install
npm run build        # dist/: ESM, CJS, React wrapper, browser bundle, .d.ts
npm test             # 26 headless checks against the built package
```
Outputs: `index.js/.cjs` (+ lazy UI chunk), `react.js/.cjs`, `pixller.min.js` (IIFE, `window.PixllerGift`), `types/`.

## Honest status
- Backend routes beyond those in the blueprint are **assumed** (see [docs/backend-contract.md](docs/backend-contract.md)). Publish the OpenAPI spec and align before production.
- No cart yet: the flow is brand → amount → pay (the blueprint's cart/bulk CSV can be added on top).
- `mobile/` (Swift / Kotlin) is untouched starter code, not part of this package.
- Old prototype source is preserved in `.legacy-backup/`.
