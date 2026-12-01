package vn.novatek.service;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.Texts;
import vn.novatek.dto.VoucherDto.*;
import vn.novatek.entity.Order;
import vn.novatek.entity.Voucher;
import vn.novatek.entity.VoucherUsage;
import vn.novatek.enums.DiscountType;
import vn.novatek.repository.VoucherRepository;
import vn.novatek.repository.VoucherUsageRepository;

@Service
@RequiredArgsConstructor
public class VoucherService {

    private final VoucherRepository vouchers;
    private final VoucherUsageRepository usages;

    public record Redemption(String code, long discountAmount) {}

    // =========================================================================
    // Khách hàng (Preview & Danh sách mã khả dụng)
    // =========================================================================

    @Transactional(readOnly = true)
    public List<PublicVoucherDto> publicAvailable(Long userId) {
        Instant now = Instant.now();
        return vouchers.findByActiveTrueOrderByCreatedAtDescIdDesc().stream()
                .filter(v -> isWithinWindow(v, now))
                .filter(v -> v.getUsageLimit() == null || v.getUsedCount() < v.getUsageLimit())
                .filter(v -> userId == null || v.getPerUserLimit() <= 0
                        || usages.countByVoucherIdAndUserIdAndRestoredFalse(v.getId(), userId) < v.getPerUserLimit())
                .map(v -> new PublicVoucherDto(
                        v.getCode(),
                        v.getName(),
                        v.getDescription(),
                        v.getDiscountType(),
                        v.getDiscountValue(),
                        v.getMaxDiscountAmount(),
                        v.getMinOrderAmount(),
                        v.getUsageLimit() == null ? null : Math.max(0, v.getUsageLimit() - v.getUsedCount()),
                        v.getEndsAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public VoucherPreviewResponse preview(Long userId, String rawCode, long subtotal) {
        String code = normalizeCode(rawCode);
        Voucher v = vouchers.findByCodeIgnoreCase(code)
                .orElseThrow(() -> ApiException.invalid("voucherCode", "Mã giảm giá không tồn tại."));
        validateEligibility(v, userId, subtotal, Instant.now());
        long discount = calculateDiscount(v, subtotal);
        return new VoucherPreviewResponse(
                v.getCode(), v.getName(), v.getDiscountType(),
                v.getDiscountValue(), v.getMaxDiscountAmount(), discount);
    }

    /**
     * Khóa dòng PESSIMISTIC_WRITE trên voucher trong cùng transaction đặt hàng:
     * kiểm tra đủ điều kiện, tăng usedCount, ghi VoucherUsage và trả snapshot giảm giá.
     */
    @Transactional
    public Redemption redeemForOrder(String rawCode, Long userId, Order order, long goodsAmount) {
        String code = normalizeCode(rawCode);
        if (code == null) return new Redemption(null, 0L);

        Voucher v = vouchers.findByCodeIgnoreCaseForUpdate(code)
                .orElseThrow(() -> ApiException.invalid("voucherCode", "Mã giảm giá không tồn tại."));
        validateEligibility(v, userId, goodsAmount, Instant.now());

        long discount = calculateDiscount(v, goodsAmount);
        v.setUsedCount(v.getUsedCount() + 1);
        vouchers.save(v);

        VoucherUsage usage = new VoucherUsage();
        usage.setVoucherId(v.getId());
        usage.setUserId(userId);
        usage.setOrderId(order.getId());
        usage.setDiscountAmount(discount);
        usage.setRestored(false);
        usages.save(usage);

        return new Redemption(v.getCode(), discount);
    }

    /** Hoàn lượt dùng đúng 1 lần khi đơn hàng bị hủy (khách hủy / admin hủy / quá hạn). */
    @Transactional
    public void restoreForOrder(Long orderId) {
        if (orderId == null) return;
        VoucherUsage usage = usages.findByOrderId(orderId).orElse(null);
        if (usage == null || usage.isRestored()) return;

        vouchers.findByIdForUpdate(usage.getVoucherId()).ifPresent(v -> {
            v.setUsedCount(Math.max(0, v.getUsedCount() - 1));
            vouchers.save(v);
        });
        usage.setRestored(true);
        usage.setRestoredAt(Instant.now());
        usages.save(usage);
    }

    // =========================================================================
    // Quản trị (CRUD)
    // =========================================================================

    @Transactional(readOnly = true)
    public List<VoucherAdminDto> adminList(String q, String state) {
        String needle = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        String st = state == null ? "" : state.trim().toUpperCase(Locale.ROOT);
        Instant now = Instant.now();
        return vouchers.findAllByOrderByCreatedAtDescIdDesc().stream()
                .filter(v -> needle.isEmpty()
                        || v.getCode().toLowerCase(Locale.ROOT).contains(needle)
                        || v.getName().toLowerCase(Locale.ROOT).contains(needle))
                .map(v -> toAdminDto(v, now))
                .filter(dto -> st.isEmpty() || "ALL".equals(st) || dto.state().equals(st))
                .toList();
    }

    @Transactional
    public VoucherAdminDto create(VoucherRequest r) {
        String code = normalizeCode(r.code());
        validateRequest(r, code, null);
        Voucher v = new Voucher();
        apply(v, r, code);
        return toAdminDto(vouchers.save(v), Instant.now());
    }

    @Transactional
    public VoucherAdminDto update(Long id, VoucherRequest r) {
        Voucher v = vouchers.findById(id).orElseThrow(ApiException::notFound);
        String code = normalizeCode(r.code());
        validateRequest(r, code, id);
        if (r.usageLimit() != null && r.usageLimit() < v.getUsedCount()) {
            throw ApiException.invalid("usageLimit",
                    "Tổng lượt dùng không được nhỏ hơn số lượt đã sử dụng (" + v.getUsedCount() + ").");
        }
        apply(v, r, code);
        return toAdminDto(vouchers.save(v), Instant.now());
    }

    @Transactional
    public VoucherAdminDto setActive(Long id, boolean active) {
        Voucher v = vouchers.findById(id).orElseThrow(ApiException::notFound);
        v.setActive(active);
        return toAdminDto(vouchers.save(v), Instant.now());
    }

    @Transactional
    public void delete(Long id) {
        Voucher v = vouchers.findById(id).orElseThrow(ApiException::notFound);
        if (v.getUsedCount() > 0) {
            throw ApiException.conflict("VOUCHER_IN_USE",
                    "Mã giảm giá đã có lượt sử dụng, chỉ có thể tắt kích hoạt để giữ lịch sử đối soát.");
        }
        vouchers.delete(v);
    }

    // =========================================================================
    // Helpers & Rules
    // =========================================================================

    public static long calculateDiscount(Voucher v, long goodsAmount) {
        if (goodsAmount <= 0 || v.getDiscountValue() <= 0) return 0L;
        long discount;
        if (v.getDiscountType() == DiscountType.PERCENT) {
            discount = Math.floorDiv(Math.multiplyExact(goodsAmount, v.getDiscountValue()), 100L);
            if (v.getMaxDiscountAmount() != null && v.getMaxDiscountAmount() > 0) {
                discount = Math.min(discount, v.getMaxDiscountAmount());
            }
        } else {
            discount = v.getDiscountValue();
        }
        return Math.min(discount, goodsAmount);
    }

    private void validateEligibility(Voucher v, Long userId, long goodsAmount, Instant now) {
        if (!v.isActive()) {
            throw ApiException.conflict("VOUCHER_INACTIVE", "Mã giảm giá hiện đang tạm ngưng.");
        }
        if (v.getStartsAt() != null && now.isBefore(v.getStartsAt())) {
            throw ApiException.conflict("VOUCHER_NOT_STARTED", "Mã giảm giá chưa đến thời gian áp dụng.");
        }
        if (v.getEndsAt() != null && now.isAfter(v.getEndsAt())) {
            throw ApiException.conflict("VOUCHER_EXPIRED", "Mã giảm giá đã hết hạn sử dụng.");
        }
        if (goodsAmount < v.getMinOrderAmount()) {
            throw ApiException.conflict("VOUCHER_MIN_ORDER",
                    "Đơn hàng cần tối thiểu " + String.format("%,d", v.getMinOrderAmount()).replace(',', '.') + "đ để áp dụng mã này.");
        }
        if (v.getUsageLimit() != null && v.getUsedCount() >= v.getUsageLimit()) {
            throw ApiException.conflict("VOUCHER_EXHAUSTED", "Mã giảm giá đã hết lượt sử dụng.");
        }
        if (userId != null && v.getPerUserLimit() > 0) {
            long userUsed = usages.countByVoucherIdAndUserIdAndRestoredFalse(v.getId(), userId);
            if (userUsed >= v.getPerUserLimit()) {
                throw ApiException.conflict("VOUCHER_USER_LIMIT", "Bạn đã sử dụng hết lượt cho mã giảm giá này.");
            }
        }
    }

    private void validateRequest(VoucherRequest r, String code, Long selfId) {
        if (code == null) throw ApiException.invalid("code", "Vui lòng nhập mã giảm giá.");
        if (vouchers.existsByCodeIgnoreCaseAndIdNot(code, selfId == null ? -1L : selfId)) {
            throw ApiException.invalid("code", "Mã giảm giá đã tồn tại.");
        }
        if (r.discountType() == DiscountType.PERCENT && r.discountValue() > 100) {
            throw ApiException.invalid("discountValue", "Giảm theo phần trăm tối đa là 100%.");
        }
        if (r.startsAt() != null && r.endsAt() != null && !r.endsAt().isAfter(r.startsAt())) {
            throw ApiException.invalid("endsAt", "Thời điểm kết thúc phải sau thời điểm bắt đầu.");
        }
    }

    private static void apply(Voucher v, VoucherRequest r, String code) {
        v.setCode(code);
        v.setName(r.name().trim());
        v.setDescription(Texts.blankToNull(r.description()));
        v.setDiscountType(r.discountType());
        v.setDiscountValue(r.discountValue());
        v.setMaxDiscountAmount(r.discountType() == DiscountType.PERCENT ? r.maxDiscountAmount() : null);
        v.setMinOrderAmount(r.minOrderAmount() == null ? 0L : r.minOrderAmount());
        v.setUsageLimit(r.usageLimit());
        v.setPerUserLimit(r.perUserLimit() == null ? 1 : r.perUserLimit());
        v.setStartsAt(r.startsAt());
        v.setEndsAt(r.endsAt());
        v.setActive(r.active() == null || r.active());
    }

    private static boolean isWithinWindow(Voucher v, Instant now) {
        if (v.getStartsAt() != null && now.isBefore(v.getStartsAt())) return false;
        return v.getEndsAt() == null || !now.isAfter(v.getEndsAt());
    }

    private static String stateOf(Voucher v, Instant now) {
        if (!v.isActive()) return "INACTIVE";
        if (v.getEndsAt() != null && now.isAfter(v.getEndsAt())) return "EXPIRED";
        if (v.getUsageLimit() != null && v.getUsedCount() >= v.getUsageLimit()) return "EXHAUSTED";
        if (v.getStartsAt() != null && now.isBefore(v.getStartsAt())) return "SCHEDULED";
        return "ACTIVE";
    }

    private static VoucherAdminDto toAdminDto(Voucher v, Instant now) {
        return new VoucherAdminDto(
                v.getId(), v.getCode(), v.getName(), v.getDescription(),
                v.getDiscountType(), v.getDiscountValue(), v.getMaxDiscountAmount(),
                v.getMinOrderAmount(), v.getUsageLimit(), v.getUsedCount(), v.getPerUserLimit(),
                v.getStartsAt(), v.getEndsAt(), v.isActive(), stateOf(v, now),
                v.getCreatedAt(), v.getUpdatedAt());
    }

    public static String normalizeCode(String raw) {
        String s = Texts.blankToNull(raw);
        return s == null ? null : s.toUpperCase(Locale.ROOT);
    }
}
