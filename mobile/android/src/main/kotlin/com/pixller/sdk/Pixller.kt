package com.pixller.sdk

import java.net.HttpURLConnection
import java.net.URL

object Pixller {
    private var tenantId: String? = null
    private var baseUrl: String? = null
    private var customerSession: String? = null

    @JvmStatic
    fun initialize(tenantId: String, baseUrl: String) {
        require(tenantId.isNotBlank()) { "tenantId is required" }
        require(baseUrl.startsWith("https://")) { "Use HTTPS for Pixller API" }
        this.tenantId = tenantId
        this.baseUrl = baseUrl.trimEnd('/')
    }

    @JvmStatic
    fun setCustomerSession(token: String) {
        require(token.isNotBlank()) { "Customer session token is required" }
        customerSession = token
    }

    fun openConnection(path: String): HttpURLConnection {
        val tenant = tenantId ?: error("Call initialize() first")
        val base = baseUrl ?: error("Call initialize() first")
        val token = customerSession ?: error("Set customer session first")
        return (URL("$base/$path".replace("//v1", "/v1")).openConnection() as HttpURLConnection).apply {
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("X-Pixller-Tenant", tenant)
            setRequestProperty("Accept", "application/json")
        }
    }
}
