// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "PixllerSDK",
    platforms: [.iOS(.v15)],
    products: [.library(name: "PixllerSDK", targets: ["PixllerSDK"])],
    targets: [.target(name: "PixllerSDK")]
)
