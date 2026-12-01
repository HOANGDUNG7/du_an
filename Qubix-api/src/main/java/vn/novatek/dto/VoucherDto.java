package vn.novatek.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import vn.novatek.enums.DiscountType;

public final class VoucherDto {
    private VoucherDto() {}

    public record VoucherRequest(
            @NotBlank(message = "Vui lòng nhập mã giảm giá.")
            @Size(max = 40, message = "Mã giảm giá tối đa 40 ký tự.")
            @Pattern(regexp = "^[A-Za-z0-9_-]+$", message = "Mã chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới.")
            String code,
            @NotBlank(message = "Vui lòng nhập tên chương trình.")
            @Size(max = 120)
            String name,
            @Size(max = 500)
            String description,
            @NotNull(message = "Vui lòng chọn loại giảm giá.")
            DiscountType discountType,
            @NotNull(message = "Vui lòng nhập mức giảm.")
            @Min(value = 1, message = "Mức giảm phải lớn hơn 0.")
            Long discountValue,
            @Min(value = 1, message = "Trần giảm tối đa phải lớn hơn 0.")
            Long maxDiscountAmount,
            @Min(value = 0, message = "Giá trị đơn tối thiểu không được âm.")
            Long minOrderAmount,
            @Min(value = 1, message = "Tổng lượt dùng tối thiểu là 1.")
            Integer usageLimit,
            @Min(value = 1, message = "Giới hạn mỗi tài khoản tối thiểu là 1.")
            Integer perUserLimit,
            Instant startsAt,
            Instant endsAt,
            Boolean active) {}

    public record VoucherActiveRequest(@NotNull Boolean active) {}

    public record VoucherAdminDto(
            Long id, String code, String name, String description,
            DiscountType discountType, long discountValue, Long maxDiscountAmount,
            long minOrderAmount, Integer usageLimit, int usedCount, int perUserLimit,
            Instant startsAt, Instant endsAt, boolean active, String state,
            Instant createdAt, Instant updatedAt) {}

    public record PublicVoucherDto(
            String code, String name, String description,
            DiscountType discountType, long discountValue, Long maxDiscountAmount,
            long minOrderAmount, Integer remainingUses, Instant endsAt) {}

    public record VoucherPreviewRequest(
            @NotBlank(message = "Vui lòng nhập mã giảm giá.") String code,
            @NotNull @Min(value = 0) Long subtotal) {}

    public record VoucherPreviewResponse(
            String code, String name, DiscountType discountType,
            long discountValue, Long maxDiscountAmount, long discountAmount) {}
}
