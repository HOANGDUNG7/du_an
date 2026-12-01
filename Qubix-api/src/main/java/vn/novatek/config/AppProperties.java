package vn.novatek.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        long shippingFee,
        long freeShippingThreshold,
        int bankTransferDeadlineHours,
        int nearDueHours,
        int defaultLowStockThreshold,
        int passwordMinLength,
        int loginMaxAttempts,
        int loginLockMinutes,
        int passwordResetMinutes,
        String frontendUrl,
        String uploadDir,
        Jwt jwt,
        Mail mail,
        Cors cors,
        Seed seed,
        Store store,
        OAuth oauth) {

    @ConstructorBinding
    public AppProperties {
        if (oauth == null) oauth = new OAuth(false);
    }

    public AppProperties(
            long shippingFee,
            long freeShippingThreshold,
            int bankTransferDeadlineHours,
            int nearDueHours,
            int defaultLowStockThreshold,
            int passwordMinLength,
            int loginMaxAttempts,
            int loginLockMinutes,
            int passwordResetMinutes,
            String frontendUrl,
            String uploadDir,
            Jwt jwt,
            Mail mail,
            Cors cors,
            Seed seed,
            Store store) {
        this(shippingFee, freeShippingThreshold, bankTransferDeadlineHours, nearDueHours, defaultLowStockThreshold,
                passwordMinLength, loginMaxAttempts, loginLockMinutes, passwordResetMinutes, frontendUrl, uploadDir,
                jwt, mail, cors, seed, store, new OAuth(false));
    }

    public boolean isOauthMockEnabled() {
        return oauth != null && oauth.mockEnabled();
    }

    public record Jwt(String secret, long ttlMinutes) {}
    public record Mail(boolean enabled, String from) {}
    public record Cors(List<String> allowedOrigins) {}
    public record Seed(String adminEmail, String adminPassword, boolean demo) {}
    public record OAuth(boolean mockEnabled) {}
    public record Store(String name, String hotline, String email, String address,
                        String bankCode, String bankName, String accountNumber, String accountName) {
        @ConstructorBinding
        public Store {
            if (bankCode == null || bankCode.isBlank()) bankCode = "MB";
        }

        public Store(String name, String hotline, String email, String address,
                     String bankName, String accountNumber, String accountName) {
            this(name, hotline, email, address, "MB", bankName, accountNumber, accountName);
        }
    }
}
