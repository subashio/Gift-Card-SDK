# Backend contract the SDK calls

Customer API, session-token auth, `/v1`. Rows marked **assumed** are NOT in the blueprint: agree them with backend engineering and put them in the OpenAPI spec. The built-in simulator implements all of them.

Headers sent on every call: `Authorization: Bearer <session>`, `X-Pixller-Tenant`, `X-Pixller-SDK`, `Accept-Language`, `Idempotency-Key` (writes).

| Route | Status |
|---|---|
| `GET /v1/catalog/brands` (`?q=`) , `GET /v1/catalog/brands/{id}` | blueprint |
| `GET /v1/catalog/categories` | blueprint (doc contract) |
| `POST /v1/quotes` → `{ quoteId?, faceValue, cashAmount, pointsRequired, fees, currency, expiresAt? }` | blueprint route, body **assumed** |
| `POST /v1/orders` (body adds `quoteId`, `recipient`, `pointsSource: "server"\|"adapter"`) | blueprint route, extras **assumed** |
| `GET /v1/orders`, `GET /v1/orders/{id}` | blueprint |
| `POST /v1/orders/{id}/pay` → `{ checkoutUrl, status? }` | blueprint route, response **assumed** |
| `GET /v1/me/vouchers` | blueprint |
| `POST /v1/me/vouchers/{id}/reveal` → `{ code, pin? }` | **assumed** |
| `GET /v1/me/vouchers/{id}/balance` → `{ balance }` | **assumed** |
| `POST /v1/orders/{id}/resend` | **assumed** |
| `GET /v1/me/points` → `{ points, asOf }` | **assumed** (server-side patterns A/C/D) |
| `POST /v1/orders/{id}/points` `{ points, holdId? }` | **assumed** (pattern B hold attach) |
| `GET /v1/theme` | **assumed**, only if `remoteTheme: true` |

Lists may be a bare array or `{ items: [...] }`. Errors: `{ code, message }` or `{ error: { code, message } }`.

Gateway page: loaded in an iframe; it may `postMessage({ type: "pixller.payment", status: "success"|"failed", orderId })` from its own origin. The SDK also polls the order, since the webhook is the source of truth.

Rules to keep: tenant scope derived server-side from the session; points hold/confirm/release; supplier timeout stays `issuing` until status check; writes idempotent; codes encrypted at rest and masked in logs.
