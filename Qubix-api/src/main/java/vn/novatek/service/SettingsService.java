package vn.novatek.service;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.StoreSettings;
import vn.novatek.dto.AdminDto.StoreSettingsRequest;
import vn.novatek.dto.ConfigDto.Bank;
import vn.novatek.dto.ConfigDto.PublicConfig;
import vn.novatek.entity.AppSetting;
import vn.novatek.repository.AppSettingRepository;

/**
 * Thông tin cửa hàng (tên, logo, liên hệ, tài khoản ngân hàng) và tham số vận hành (phí ship,
 * ngưỡng miễn phí vận chuyển, hạn chuyển khoản) Admin sửa được và lưu trong app_settings;
 * chưa có thì dùng giá trị mặc định trong application.yml.
 */
@Service
@RequiredArgsConstructor
public class SettingsService {
    private static final String KEY_SHIPPING_FEE = "shipping.fee";
    private static final String KEY_FREE_SHIPPING_THRESHOLD = "shipping.freeThreshold";
    private static final String KEY_BANK_DEADLINE_HOURS = "order.bankTransferDeadlineHours";

    private final AppSettingRepository repo;
    private final AppProperties props;

    @Transactional(readOnly = true)
    public StoreSettings get() {
        Map<String, String> m = new HashMap<>();
        repo.findAll().forEach(s -> m.put(s.getKey(), s.getValue()));
        AppProperties.Store d = props.store() != null
                ? props.store()
                : new AppProperties.Store("Qubix", "1900 636 888", "cskh@qubix.vn", "", "MB", "MB Bank", "0987654321", "CONG TY QUBIX");
        String defaultBankCode = d.bankCode() == null || d.bankCode().isBlank() ? "MB" : d.bankCode().trim().toUpperCase(Locale.ROOT);
        String rawBankCode = m.get("bank.code");
        String bankCode = (rawBankCode == null || rawBankCode.isBlank())
                ? defaultBankCode
                : rawBankCode.trim().toUpperCase(Locale.ROOT);
        String bankName = nonPlaceholder(m.get("bank.name"), d.bankName(), "Ngân hàng (cập nhật)");
        String accountNumber = nonPlaceholder(m.get("bank.accountNumber"), d.accountNumber(), "0000000000");
        return new StoreSettings(
                m.getOrDefault("store.name", d.name()), blankToNull(m.get("store.logoUrl")),
                m.getOrDefault("store.hotline", d.hotline()), m.getOrDefault("store.email", d.email()),
                m.getOrDefault("store.address", d.address()),
                bankCode, bankName, accountNumber,
                m.getOrDefault("bank.accountName", d.accountName()),
                parseLong(m.get(KEY_SHIPPING_FEE), props.shippingFee(), 0L),
                parseLong(m.get(KEY_FREE_SHIPPING_THRESHOLD), props.freeShippingThreshold(), 0L),
                (int) parseLong(m.get(KEY_BANK_DEADLINE_HOURS), props.bankTransferDeadlineHours(), 1L));
    }

    @Transactional(readOnly = true)
    public long shippingFee() {
        return repo.findById(KEY_SHIPPING_FEE)
                .map(s -> parseLong(s.getValue(), props.shippingFee(), 0L))
                .orElse(props.shippingFee());
    }

    @Transactional(readOnly = true)
    public long freeShippingThreshold() {
        return repo.findById(KEY_FREE_SHIPPING_THRESHOLD)
                .map(s -> parseLong(s.getValue(), props.freeShippingThreshold(), 0L))
                .orElse(props.freeShippingThreshold());
    }

    @Transactional(readOnly = true)
    public int bankTransferDeadlineHours() {
        return repo.findById(KEY_BANK_DEADLINE_HOURS)
                .map(s -> (int) parseLong(s.getValue(), props.bankTransferDeadlineHours(), 1L))
                .orElse(props.bankTransferDeadlineHours());
    }

    public String storeName() {
        return get().name();
    }

    @Transactional
    public StoreSettings update(StoreSettingsRequest r) {
        put("store.name", r.name());
        put("store.hotline", r.hotline());
        put("store.email", r.email());
        put("store.address", r.address());
        if (r.bankCode() != null && !r.bankCode().isBlank()) {
            put("bank.code", r.bankCode().trim().toUpperCase(Locale.ROOT));
        }
        put("bank.name", r.bankName());
        put("bank.accountNumber", r.accountNumber());
        put("bank.accountName", r.accountName());
        if (r.shippingFee() != null) put(KEY_SHIPPING_FEE, String.valueOf(r.shippingFee()));
        if (r.freeShippingThreshold() != null) put(KEY_FREE_SHIPPING_THRESHOLD, String.valueOf(r.freeShippingThreshold()));
        if (r.bankTransferDeadlineHours() != null) put(KEY_BANK_DEADLINE_HOURS, String.valueOf(r.bankTransferDeadlineHours()));
        return get();
    }

    /** Trả về URL logo cũ để nơi gọi xóa tệp. */
    @Transactional
    public String replaceLogo(String newUrl) {
        String old = repo.findById("store.logoUrl").map(AppSetting::getValue).orElse(null);
        put("store.logoUrl", newUrl);
        return old;
    }

    @Transactional(readOnly = true)
    public PublicConfig publicConfig() {
        StoreSettings s = get();
        return new PublicConfig(s.name(), s.logoUrl(), s.hotline(), s.email(), s.address(),
                s.shippingFee(), s.freeShippingThreshold(), s.bankTransferDeadlineHours(),
                props.passwordMinLength(), new Bank(s.bankCode(), s.bankName(), s.accountNumber(), s.accountName()));
    }

    private static String nonPlaceholder(String stored, String fallback, String placeholder) {
        if (stored == null || stored.isBlank() || stored.trim().equalsIgnoreCase(placeholder)) {
            return fallback;
        }
        return stored;
    }

    private static long parseLong(String raw, long fallback, long min) {
        if (raw == null || raw.isBlank()) return fallback;
        try {
            long val = Long.parseLong(raw.trim());
            return val >= min ? val : fallback;
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    private void put(String key, String value) {
        repo.save(new AppSetting(key, value == null ? "" : value.trim()));
    }
}
