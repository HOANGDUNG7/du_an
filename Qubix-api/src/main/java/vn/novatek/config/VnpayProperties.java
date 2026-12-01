package vn.novatek.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.vnpay")
public record VnpayProperties(
        String tmnCode,
        String hashSecret,
        String payUrl,
        String returnUrl,
        boolean simulate) {

    public boolean isSimulationMode() {
        return simulate || tmnCode == null || tmnCode.isBlank() || "QUBIXDEMO".equalsIgnoreCase(tmnCode.trim());
    }
}
