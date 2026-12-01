package vn.novatek.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import vn.novatek.dto.CartDto.CartItemRequest;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.PaymentStatus;

public final class OrderDto {
    private OrderDto() {}

    public record ShippingAddress(
            @NotBlank(message = "Vui lòng nhập họ tên người nhận.") @Size(max = 120) String fullName,
            @NotBlank(message = "Vui lòng nhập số điện thoại.")
            @Pattern(regexp = "^0(3|5|7|8|9)\\d{8}$", message = "Số điện thoại Việt Nam phải gồm 10 chữ số hợp lệ (VD: 0912345678).") String phone,
            @NotBlank(message = "Vui lòng nhập tỉnh/thành phố.") @Size(max = 80) String province,
            @Size(max = 80) String district,
            @NotBlank(message = "Vui lòng nhập phường/xã.") @Size(max = 80) String ward,
            @NotBlank(message = "Vui lòng nhập địa chỉ chi tiết.") @Size(max = 255) String addressLine) {
        public ShippingAddress(String fullName, String phone, String province, String ward, String addressLine) {
            this(fullName, phone, province, "", ward, addressLine);
        }
    }

    public record CreateOrderRequest(
            @NotEmpty(message = "Giỏ hàng đang trống.") @Valid List<@Valid CartItemRequest> items,
            @NotNull(message = "Thiếu địa chỉ giao hàng.") @Valid ShippingAddress shippingAddress,
            @NotNull(message = "Vui lòng chọn phương thức thanh toán.") PaymentMethod paymentMethod,
            @Size(max = 500, message = "Ghi chú tối đa 500 ký tự.") String note,
            @Size(max = 40, message = "Mã giảm giá tối đa 40 ký tự.") String voucherCode) {
        public CreateOrderRequest(List<CartItemRequest> items, ShippingAddress shippingAddress,
                                  PaymentMethod paymentMethod, String note) {
            this(items, shippingAddress, paymentMethod, note, null);
        }
    }

    public record CancelRequest(@Size(max = 500) String reason) {}

    /** Phản hồi gọn nhẹ phục vụ auto-polling trạng thái thanh toán (chống IDOR theo userId). */
    public record PaymentStatusResponse(
            String orderCode,
            OrderStatus status,
            PaymentMethod paymentMethod,
            PaymentStatus paymentStatus,
            Instant paidAt,
            Instant paymentDeadline,
            long totalAmount) {}

    public record OrderItemDto(Long id, Long variantId, String productSlug, String productName, String variantName,
                               String colorName, String sku, String imageUrl, String categorySlug,
                               long unitPrice, int quantity, long lineTotal,
                               boolean reviewed, Integer reviewRating, String reviewComment,
                               List<String> reviewImages, Instant reviewedAt) {
        public OrderItemDto(Long variantId, String productSlug, String productName, String variantName,
                            String colorName, String sku, String imageUrl, String categorySlug,
                            long unitPrice, int quantity, long lineTotal) {
            this(null, variantId, productSlug, productName, variantName, colorName, sku, imageUrl, categorySlug,
                    unitPrice, quantity, lineTotal, false, null, null, null, null);
        }

        public OrderItemDto withReview(Integer rating, String comment, List<String> images, Instant at) {
            return new OrderItemDto(id, variantId, productSlug, productName, variantName, colorName, sku, imageUrl,
                    categorySlug, unitPrice, quantity, lineTotal, true, rating, comment, images, at);
        }
    }

    public record HistoryDto(OrderStatus status, Instant at, String by, String note) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderResponse(String code, OrderStatus status, PaymentStatus paymentStatus,
                                PaymentMethod paymentMethod, Instant createdAt, Instant paymentDeadline,
                                long subtotal, String voucherCode, long discountAmount, long shippingFee, long totalAmount,
                                String note, ShippingAddress shippingAddress, List<OrderItemDto> items,
                                String cancelReason, List<HistoryDto> history) {
        public OrderResponse(String code, OrderStatus status, PaymentStatus paymentStatus,
                             PaymentMethod paymentMethod, Instant createdAt, Instant paymentDeadline,
                             long subtotal, long shippingFee, long totalAmount, String note,
                             ShippingAddress shippingAddress, List<OrderItemDto> items,
                             String cancelReason, List<HistoryDto> history) {
            this(code, status, paymentStatus, paymentMethod, createdAt, paymentDeadline,
                    subtotal, null, 0L, shippingFee, totalAmount, note, shippingAddress, items, cancelReason, history);
        }

        public OrderResponse withHistory(List<HistoryDto> h) {
            return new OrderResponse(code, status, paymentStatus, paymentMethod, createdAt, paymentDeadline,
                    subtotal, voucherCode, discountAmount, shippingFee, totalAmount, note, shippingAddress, items, cancelReason, h);
        }

        public OrderResponse withItems(List<OrderItemDto> enrichedItems) {
            return new OrderResponse(code, status, paymentStatus, paymentMethod, createdAt, paymentDeadline,
                    subtotal, voucherCode, discountAmount, shippingFee, totalAmount, note, shippingAddress, enrichedItems, cancelReason, history);
        }
    }
}
