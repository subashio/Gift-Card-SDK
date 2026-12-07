# Pixller iOS SDK — native integration starter

Target distribution: Swift Package Manager (`PixllerSDK`).

This folder documents the native contract; it is not yet a production-ready gift-card UI.

## Host app integration

Add the package once it is published as a Swift package, then configure it:

```swift
import PixllerSDK

let config = PixllerConfiguration(
    tenantId: "abc-bank",
    baseURL: URL(string: "https://sandbox-api.YOUR-DOMAIN")!,
    environment: .sandbox
)
Pixller.shared.configure(config)
Pixller.shared.setCustomerSession(token: customerSession)
```

The customer session must be minted by the host backend. Never embed the Pixller server key in the iOS app.

## Required native modules

- Catalogue and category screens
- Brand detail and denomination selection
- Quote and checkout
- Order status and voucher display
- Theme decoder and UIKit/SwiftUI token mapping
- Session expiry and refresh callback
- Accessibility, localization, analytics and tests

## API contract

Use the same customer API paths and lifecycle described in the root README. Keep supplier and gateway integrations on Pixller's backend.
