package vn.novatek.dto;

public final class ConfigDto {
    private ConfigDto() {}

    public record Bank(String bankCode, String bankName, String accountNumber, String accountName) {
        public Bank(String bankName, String accountNumber, String accountName) {
            this("MB", bankName, accountNumber, accountName);
        }
    }

    public record PublicConfig(String storeName, String logoUrl, String hotline, String email, String address,
                               long shippingFee, long freeShippingThreshold, int bankTransferDeadlineHours,
                               int minPasswordLength, Bank bank) {}
}
