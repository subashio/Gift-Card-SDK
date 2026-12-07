import Foundation

public enum PixllerEnvironment {
    case sandbox
    case production
}

public struct PixllerConfiguration {
    public let tenantId: String
    public let baseURL: URL
    public let environment: PixllerEnvironment

    public init(tenantId: String, baseURL: URL, environment: PixllerEnvironment) {
        self.tenantId = tenantId
        self.baseURL = baseURL
        self.environment = environment
    }
}

public final class PixllerSDK {
    public static let shared = PixllerSDK()
    private(set) public var configuration: PixllerConfiguration?
    private var customerSession: String?

    private init() {}

    public func configure(_ configuration: PixllerConfiguration) {
        precondition(!configuration.tenantId.isEmpty, "tenantId is required")
        self.configuration = configuration
    }

    public func setCustomerSession(token: String) {
        precondition(!token.isEmpty, "Customer session token is required")
        self.customerSession = token
    }

    public func authorizedRequest(path: String) throws -> URLRequest {
        guard let configuration, let customerSession else {
            throw NSError(domain: "PixllerSDK", code: 401,
                          userInfo: [NSLocalizedDescriptionKey: "Configure SDK and set customer session first"])
        }
        guard let url = URL(string: path, relativeTo: configuration.baseURL) else {
            throw NSError(domain: "PixllerSDK", code: 400)
        }
        var request = URLRequest(url: url)
        request.setValue("Bearer \(customerSession)", forHTTPHeaderField: "Authorization")
        request.setValue(configuration.tenantId, forHTTPHeaderField: "X-Pixller-Tenant")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        return request
    }
}
