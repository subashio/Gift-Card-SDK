# Pixller Android SDK — native integration starter

Target distribution: Android AAR / Maven artifact.

This folder contains a Kotlin client foundation and integration contract, not a complete production storefront UI.

## Host app integration

```kotlin
Pixller.initialize(
    context = applicationContext,
    tenantId = "pqr-rewards",
    baseUrl = "https://sandbox-api.YOUR-DOMAIN"
)
Pixller.setCustomerSession(customerSession)
```

The host backend creates the short-lived customer session. Do not embed Pixller server credentials in the Android application.

## Required native modules

Catalogue, category, brand detail, quote, checkout, order status, voucher display, theme mapping, session refresh, accessibility, localization and tests.

Use the same API contract and purchase lifecycle as the Web SDK. Supplier and payment credentials remain on Pixller's backend.
