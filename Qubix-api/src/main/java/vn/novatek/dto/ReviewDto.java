package vn.novatek.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import vn.novatek.common.PageResponse;

public final class ReviewDto {
    private ReviewDto() {}

    public record CreateReviewRequest(
            @NotNull(message = "Thiếu mã sản phẩm trong đơn hàng.") Long orderItemId,
            @NotNull(message = "Vui lòng chọn số sao đánh giá.")
            @Min(value = 1, message = "Số sao tối thiểu là 1.")
            @Max(value = 5, message = "Số sao tối đa là 5.") Integer rating,
            @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự.") String comment,
            @Size(max = 5, message = "Tối đa 5 hình ảnh cho mỗi đánh giá.") List<String> images) {}

    public record ReviewItemDto(
            Long id,
            Long orderItemId,
            String orderCode,
            Long productId,
            String productSlug,
            String productName,
            String productImageUrl,
            String authorName,
            int rating,
            String comment,
            String variantName,
            List<String> images,
            boolean verifiedPurchase,
            Instant createdAt) {}

    public record ReviewSummaryDto(
            double averageRating,
            long totalReviews,
            Map<Integer, Long> starCounts,
            long withCommentCount,
            long withImagesCount) {}

    public record ProductReviewsResponse(
            ReviewSummaryDto summary,
            PageResponse<ReviewItemDto> reviews) {}

    public record PendingReviewItemDto(
            Long orderItemId,
            String orderCode,
            Instant orderCompletedAt,
            Long productId,
            String productSlug,
            String productName,
            String variantName,
            String imageUrl,
            String categorySlug,
            long unitPrice,
            int quantity) {}

    public record UploadedImageResponse(String url) {}
}
