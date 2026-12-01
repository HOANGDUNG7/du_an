package vn.novatek.dto;

import com.fasterxml.jackson.annotation.JsonCreator;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import vn.novatek.dto.CatalogDto.ProductAttributeDto;
import vn.novatek.dto.CatalogDto.SpecDto;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.enums.MovementType;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.PaymentStatus;
import vn.novatek.enums.RefundStatus;
import vn.novatek.enums.Role;

/** DTO của khu vực quản trị (/api/admin/**). */
public final class AdminDto {
    private AdminDto() {}

    public record StatusRequest(@NotNull(message = "Thiếu trạng thái.") CatalogStatus status) {}

    // ---------- Danh mục, thương hiệu ----------
    public record CategoryRequest(
            @NotBlank(message = "Vui lòng nhập tên danh mục.") @Size(max = 100) String name,
            @Size(max = 120, message = "Slug tối đa 120 ký tự.") String slug,
            @Size(max = 2000) String description,
            Long parentId,
            Integer sortOrder) {}

    public record CategoryAdmin(Long id, String name, String slug, String description, Long parentId,
                                CatalogStatus status, int sortOrder, long productCount,
                                List<CategoryAdmin> children) {}

    public record BrandRequest(
            @NotBlank(message = "Vui lòng nhập tên thương hiệu.") @Size(max = 100) String name,
            @Size(max = 2000) String description) {}

    public record BrandAdmin(Long id, String name, String slug, String logoUrl, String description,
                             CatalogStatus status, long productCount) {
        public BrandAdmin withCount(long c) {
            return new BrandAdmin(id, name, slug, logoUrl, description, status, c);
        }
    }

    // ---------- Sản phẩm, phiên bản ----------
    public record VariantCreateRequest(
            @NotBlank(message = "Vui lòng nhập SKU.") @Size(max = 50) String sku,
            @Size(max = 100) String name,
            @Size(max = 50) String colorName,
            @jakarta.validation.constraints.Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "Mã màu dạng #rrggbb.") String colorHex,
            @NotNull(message = "Vui lòng nhập giá bán.") @Min(value = 1, message = "Giá bán phải lớn hơn 0.") Long price,
            Long promoPrice,
            @Min(value = 0, message = "Tồn kho không được âm.") Integer stock,
            @Min(value = 0, message = "Ngưỡng cảnh báo không được âm.") Integer lowStockThreshold,
            Long configurationValueId, Long colorValueId, List<@NotNull Long> attributeValueIds) {}

    public record VariantUpdateRequest(
            @NotBlank(message = "Vui lòng nhập SKU.") @Size(max = 50) String sku,
            @Size(max = 100) String name,
            @Size(max = 50) String colorName,
            @jakarta.validation.constraints.Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "Mã màu dạng #rrggbb.") String colorHex,
            @NotNull(message = "Vui lòng nhập giá bán.") @Min(value = 1, message = "Giá bán phải lớn hơn 0.") Long price,
            Long promoPrice,
            @Min(value = 0, message = "Ngưỡng cảnh báo không được âm.") Integer lowStockThreshold,
            Long configurationValueId, Long colorValueId, List<@NotNull Long> attributeValueIds) {}

    public record BulkVariantRequest(@NotEmpty @Valid List<@NotNull VariantBulkItemRequest> variants) {}

    public record VariantBulkItemRequest(
            @NotBlank(message = "Vui lòng nhập SKU.") @Size(max = 50) String sku,
            @NotNull List<@NotNull Long> attributeValueIds,
            @NotNull @Min(value = 1, message = "Giá bán phải lớn hơn 0.") Long price,
            Long promoPrice,
            @NotNull @Min(value = 0, message = "Tồn kho không được âm.") Integer stock,
            @Min(value = 0, message = "Ngưỡng cảnh báo không được âm.") Integer lowStockThreshold) {}

    public record ProductAttributeRequest(
            @NotBlank @Size(max = 50) String code,
            @NotBlank @Size(max = 100) String name,
            @NotNull Integer sortOrder,
            @NotBlank @Size(max = 30) String displayType) {}

    public record ProductAttributeOrderRequest(@NotNull List<@NotNull Long> attributeIds) {}

    public record AttributeValueRequest(
            @NotBlank(message = "Vui lòng nhập giá trị.") @Size(max = 120) String value,
            @jakarta.validation.constraints.Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "Mã màu dạng #rrggbb.")
            String colorHex,
            Integer sortOrder,
            Boolean active) {}

    public record AttributeValueOrderRequest(
            @NotNull List<@NotNull Long> valueIds) {}

    public record AttributeImageOrderRequest(
            @NotNull List<@NotNull Long> imageIds) {}

    public record ProductCreateRequest(
            @NotBlank(message = "Vui lòng nhập tên sản phẩm.") @Size(max = 200) String name,
            @NotNull(message = "Vui lòng chọn danh mục.") Long categoryId,
            @NotNull(message = "Vui lòng chọn thương hiệu.") Long brandId,
            @Size(max = 20000) String description,
            @Valid List<@Valid SpecDto> specs,
            Integer sortOrder,
            Boolean pinnedInMenu,
            @Valid VariantCreateRequest variant,
            @Valid List<@NotNull @Valid VariantCreateRequest> additionalVariants) {
        public ProductCreateRequest(String name, Long categoryId, Long brandId, String description,
                                    List<SpecDto> specs, Integer sortOrder, VariantCreateRequest variant,
                                    List<VariantCreateRequest> additionalVariants) {
            this(name, categoryId, brandId, description, specs, sortOrder, false, variant, additionalVariants);
        }
    }

    public record ProductUpdateRequest(
            @NotBlank(message = "Vui lòng nhập tên sản phẩm.") @Size(max = 200) String name,
            @NotNull(message = "Vui lòng chọn danh mục.") Long categoryId,
            @NotNull(message = "Vui lòng chọn thương hiệu.") Long brandId,
            @Size(max = 20000) String description,
            @Valid List<@Valid SpecDto> specs,
            Integer sortOrder,
            Boolean pinnedInMenu) {
        public ProductUpdateRequest(String name, Long categoryId, Long brandId, String description,
                                    List<SpecDto> specs, Integer sortOrder) {
            this(name, categoryId, brandId, description, specs, sortOrder, null);
        }
    }

    public record ImageAdmin(Long id, String url, String alt, int sortOrder) {}

    public record VariantAdmin(Long id, String sku, String name, String colorName, String colorHex,
                               String imageUrl, String imageOverrideUrl,
                               long price, Long promoPrice, int stock, Integer lowStockThreshold,
                               int effectiveThreshold, String stockState, CatalogStatus status,
                               String updatedByName, Instant updatedAt, List<Long> attributeValueIds) {
        public VariantAdmin withState(int effective, String state) {
            return new VariantAdmin(id, sku, name, colorName, colorHex, imageUrl, imageOverrideUrl, price, promoPrice, stock,
                    lowStockThreshold, effective, state, status, updatedByName, updatedAt, attributeValueIds);
        }
    }

    public record ProductAdminItem(Long id, String slug, String name, String thumbnailUrl, Long categoryId,
                                   String categoryName, Long brandId, String brandName, CatalogStatus status,
                                   int variantCount, int totalStock, Long minPrice, String stockState,
                                   boolean pinnedInMenu, String updatedByName, Instant updatedAt) {
        public ProductAdminItem(Long id, String slug, String name, String thumbnailUrl, Long categoryId,
                                String categoryName, Long brandId, String brandName, CatalogStatus status,
                                int variantCount, int totalStock, Long minPrice, String stockState,
                                String updatedByName, Instant updatedAt) {
            this(id, slug, name, thumbnailUrl, categoryId, categoryName, brandId, brandName, status,
                    variantCount, totalStock, minPrice, stockState, false, updatedByName, updatedAt);
        }
    }

    public record ProductAdminDetail(Long id, String slug, String name, String description, Long categoryId,
                                     Long brandId, CatalogStatus status, int sortOrder, boolean pinnedInMenu,
                                     List<ImageAdmin> images, List<SpecDto> specs, List<VariantAdmin> variants,
                                     String updatedByName, Instant updatedAt, Instant createdAt,
                                     List<ProductAttributeDto> attributes) {
        public ProductAdminDetail(Long id, String slug, String name, String description, Long categoryId,
                                  Long brandId, CatalogStatus status, int sortOrder, List<ImageAdmin> images,
                                  List<SpecDto> specs, List<VariantAdmin> variants,
                                  String updatedByName, Instant updatedAt, Instant createdAt,
                                  List<ProductAttributeDto> attributes) {
            this(id, slug, name, description, categoryId, brandId, status, sortOrder, false, images, specs,
                    variants, updatedByName, updatedAt, createdAt, attributes);
        }
    }

    // ---------- Tồn kho ----------
    public enum AdjustReason { RESTOCK, DAMAGED, OTHER }

    public record AdjustRequest(
            @NotNull(message = "Vui lòng nhập số lượng thay đổi.") Integer delta,
            @NotNull(message = "Vui lòng chọn lý do.") AdjustReason reason,
            @Size(max = 400) String description) {}

    public record StocktakeRequest(
            @NotNull(message = "Vui lòng nhập số lượng đếm được.") @Min(value = 0, message = "Số lượng không được âm.") Integer countedQuantity,
            @NotBlank(message = "Kiểm kê bắt buộc nhập ghi chú.") @Size(max = 400) String note) {}

    public record ThresholdRequest(
            @NotNull(message = "Vui lòng nhập ngưỡng cảnh báo.") @Min(value = 0, message = "Ngưỡng không được âm.") Integer threshold) {}

    public record InventoryItem(Long variantId, String sku, String productName, String variantName, String colorName,
                                int stock, int threshold, CatalogStatus status, String state) {}

    public record MovementDto(Long id, String sku, String productName, String variantName, MovementType type,
                              int qtyBefore, int qtyChange, int qtyAfter, String orderCode, String actorName,
                              String reason, Instant createdAt) {}

    // ---------- Đơn hàng ----------
    public record TransitionRequest(
            @NotNull(message = "Thiếu trạng thái đích.") OrderStatus to,
            OrderStatus expectedStatus,
            @Size(max = 500) String reason,
            @Size(max = 50) String carrier,
            @Size(max = 80) String trackingCode,
            @Size(max = 500) String note) {}

    public record NoteRequest(@NotBlank(message = "Vui lòng nhập ghi chú.") @Size(max = 1000) String note) {}

    public record OptionalNoteRequest(@Size(max = 500) String note) {}

    /** dueState: OVERDUE, SOON hoặc null (không áp dụng / còn xa). */
    public record AdminOrderItem(Long id, String code, String customerName, String recipientName, String phone,
                                 String email, Instant createdAt, Instant paymentDueAt, String dueState,
                                 long totalAmount, PaymentMethod paymentMethod, PaymentStatus paymentStatus,
                                 OrderStatus status, boolean refundPending) {}

    public record HistoryAdmin(OrderStatus from, OrderStatus to, String actorType, String actorName,
                               String note, Instant at) {}

    public record PaymentEventDto(String type, String note, String actorName, Instant at) {}

    public record NoteDto(Long id, String adminName, String content, Instant at) {}

    public record RefundDto(long amount, String reason, RefundStatus status, Instant createdAt,
                            String processedByName, Instant processedAt, String note) {}

    public record AdminOrderDetail(Long id, String code, Long customerId, String customerName, String customerEmail,
                                   OrderDto.ShippingAddress shippingAddress, String customerNote,
                                   OrderStatus status, PaymentMethod paymentMethod, PaymentStatus paymentStatus,
                                   Instant createdAt, Instant paymentDueAt, String dueState, Instant completedAt,
                                   long subtotal, String voucherCode, long discountAmount, long shippingFee, long totalAmount,
                                   String carrier, String trackingCode, String cancelReason, boolean stockRestored,
                                   List<OrderDto.OrderItemDto> items, List<HistoryAdmin> history,
                                   List<PaymentEventDto> paymentEvents, RefundDto refund, List<NoteDto> notes,
                                   List<OrderStatus> allowedTransitions) {}

    // ---------- Tài khoản ----------
    public record AdminUserItem(Long id, String fullName, String email, String phone, Role role,
                                boolean locked, boolean mustChangePassword, int failedAttempts,
                                Instant lockedUntil, String oauthProvider, Instant createdAt) {}

    public record UpdateRoleRequest(
            @NotNull(message = "Vui lòng chọn vai trò.") Role role) {}

    public record AdminUserDetail(AdminUserItem user, List<AccountDto.AddressDto> addresses,
                                  List<AdminOrderItem> orders) {}

    public record CreateAdminRequest(
            @NotBlank(message = "Vui lòng nhập họ tên.") @Size(max = 120) String fullName,
            @NotBlank(message = "Vui lòng nhập email.") @Email(message = "Email không hợp lệ.") String email,
            @NotBlank(message = "Vui lòng nhập mật khẩu tạm.") @Size(max = 72) String temporaryPassword) {}

    // ---------- Dashboard, báo cáo ----------
    public record Cards(long revenueToday, long revenueWeek, long revenueMonth, long newOrdersToday,
                        long pendingOrders, long processingOrders, long bankAwaiting, long bankOverdue,
                        long refundPending, long newCustomersMonth, long lowStockVariants, long outOfStockVariants) {}

    public record SeriesPoint(String label, long value, long orders) {}

    public record StatusCount(String key, long count) {}

    public record CategoryRevenue(Long categoryId, String name, long revenue) {}

    public record TopProduct(Long productId, String name, long quantity, long revenue) {}

    public record DashboardResponse(Cards cards, List<SeriesPoint> revenue, List<StatusCount> statusRatio,
                                    List<CategoryRevenue> categoryRevenue, List<TopProduct> topProducts,
                                    List<InventoryItem> stockAlerts) {}

    public record OrdersReport(long total, long cancelled, long refundedAmount,
                               List<StatusCount> byStatus, List<StatusCount> byMethod) {}

    public record ProductRankRow(int rank, String sku, String productName, String variantName,
                                 long quantity, long revenue) {}

    // ---------- Cài đặt cửa hàng ----------
    public record StoreSettings(String name, String logoUrl, String hotline, String email, String address,
                                String bankCode, String bankName, String accountNumber, String accountName,
                                long shippingFee, long freeShippingThreshold, int bankTransferDeadlineHours) {
        public StoreSettings(String name, String logoUrl, String hotline, String email, String address,
                             String bankName, String accountNumber, String accountName,
                             long shippingFee, long freeShippingThreshold, int bankTransferDeadlineHours) {
            this(name, logoUrl, hotline, email, address, "MB", bankName, accountNumber, accountName,
                    shippingFee, freeShippingThreshold, bankTransferDeadlineHours);
        }
    }

    public record StoreSettingsRequest(
            @NotBlank(message = "Vui lòng nhập tên cửa hàng.") @Size(max = 100) String name,
            @Size(max = 40) String hotline,
            @Size(max = 120) String email,
            @Size(max = 300) String address,
            @Size(max = 20) String bankCode,
            @Size(max = 100) String bankName,
            @Size(max = 40) String accountNumber,
            @Size(max = 100) String accountName,
            @Min(value = 0, message = "Phí vận chuyển không được âm.") Long shippingFee,
            @Min(value = 0, message = "Ngưỡng miễn phí vận chuyển không được âm.") Long freeShippingThreshold,
            @Min(value = 1, message = "Hạn thanh toán chuyển khoản tối thiểu 1 giờ.") Integer bankTransferDeadlineHours) {
        @JsonCreator
        public StoreSettingsRequest {}

        public StoreSettingsRequest(String name, String hotline, String email, String address,
                                    String bankName, String accountNumber, String accountName,
                                    Long shippingFee, Long freeShippingThreshold, Integer bankTransferDeadlineHours) {
            this(name, hotline, email, address, null, bankName, accountNumber, accountName,
                    shippingFee, freeShippingThreshold, bankTransferDeadlineHours);
        }

        public StoreSettingsRequest(String name, String hotline, String email, String address,
                                    String bankName, String accountNumber, String accountName) {
            this(name, hotline, email, address, null, bankName, accountNumber, accountName, null, null, null);
        }
    }
}
