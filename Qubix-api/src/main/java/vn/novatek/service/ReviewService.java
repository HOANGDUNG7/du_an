package vn.novatek.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.PageResponse;
import vn.novatek.common.Texts;
import vn.novatek.dto.ReviewDto.*;
import vn.novatek.entity.Order;
import vn.novatek.entity.OrderItem;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductReview;
import vn.novatek.enums.OrderStatus;
import vn.novatek.repository.OrderItemRepository;
import vn.novatek.repository.OrderRepository;
import vn.novatek.repository.ProductRepository;
import vn.novatek.repository.ProductReviewRepository;
import vn.novatek.security.AuthUser;

@Service
@RequiredArgsConstructor
public class ReviewService {
    private final ProductReviewRepository reviews;
    private final ProductRepository products;
    private final OrderRepository orders;
    private final OrderItemRepository orderItems;

    @Transactional(readOnly = true)
    public ProductReviewsResponse productReviews(String slug, Integer rating, boolean hasComment, boolean hasImages,
                                                 int page, int size) {
        Product product = products.findBySlug(slug).orElseThrow(ApiException::notFound);
        List<ProductReview> all = reviews.findByProductIdOrderByCreatedAtDescIdDesc(product.getId());

        Map<Integer, Long> starCounts = new LinkedHashMap<>();
        for (int star = 5; star >= 1; star--) {
            starCounts.put(star, 0L);
        }
        long sum = 0;
        long withComment = 0;
        long withImages = 0;
        for (ProductReview r : all) {
            sum += r.getRating();
            starCounts.computeIfPresent(r.getRating(), (k, v) -> v + 1);
            if (r.getComment() != null && !r.getComment().isBlank()) withComment++;
            if (!r.imageList().isEmpty()) withImages++;
        }
        double avg = all.isEmpty() ? 0.0 : Math.round((sum * 10.0) / all.size()) / 10.0;
        ReviewSummaryDto summary = new ReviewSummaryDto(avg, all.size(), starCounts, withComment, withImages);

        int pg = Math.max(page, 0);
        int sz = Math.min(Math.max(size, 1), 50);
        Integer ratingFilter = (rating != null && rating >= 1 && rating <= 5) ? rating : null;
        Page<ProductReview> paged = reviews.searchByProduct(
                product.getId(),
                ratingFilter,
                hasComment,
                hasImages,
                PageRequest.of(pg, sz, Sort.by(Sort.Direction.DESC, "createdAt", "id")));

        String thumb = product.getImages().isEmpty() ? null : product.getImages().get(0).getUrl();
        PageResponse<ReviewItemDto> reviewPage = PageResponse.of(paged, r -> toDto(r, null, product.getSlug(), product.getName(), thumb));
        return new ProductReviewsResponse(summary, reviewPage);
    }

    @Transactional
    public ReviewItemDto create(AuthUser user, CreateReviewRequest req) {
        OrderItem item = orderItems.findById(req.orderItemId()).orElseThrow(ApiException::notFound);
        Order order = item.getOrder();
        if (order == null || !order.getUser().getId().equals(user.id())) {
            throw ApiException.notFound();
        }
        if (order.getStatus() != OrderStatus.COMPLETED) {
            throw ApiException.conflict("ORDER_NOT_COMPLETED",
                    "Chỉ có thể đánh giá sản phẩm sau khi đơn hàng đã giao thành công (Hoàn thành).");
        }
        if (reviews.existsByOrderItemId(item.getId())) {
            throw ApiException.conflict("ALREADY_REVIEWED", "Bạn đã đánh giá sản phẩm này trong đơn hàng rồi.");
        }

        ProductReview review = new ProductReview();
        review.setOrderId(order.getId());
        review.setOrderItemId(item.getId());
        review.setProductId(item.getProductId());
        review.setVariantId(item.getVariantId());
        review.setUserId(user.id());
        review.setAuthorName(user.fullName());
        review.setVariantName(item.getVariantName());
        review.setRating(req.rating());
        review.setComment(Texts.blankToNull(req.comment()));
        List<String> validImages = validateReviewImages(req.images());
        review.setImageList(validImages);
        review.setCreatedAt(Instant.now());
        reviews.save(review);

        refreshProductRating(item.getProductId());
        return toDto(review, order.getCode(), item.getProductSlug(), item.getProductName(), item.getImageUrl());
    }

    @Transactional(readOnly = true)
    public List<ReviewItemDto> myReviews(AuthUser user) {
        List<ProductReview> list = reviews.findByUserIdOrderByCreatedAtDescIdDesc(user.id());
        if (list.isEmpty()) return List.of();
        Map<Long, OrderItem> itemById = orderItems.findAllById(
                list.stream().map(ProductReview::getOrderItemId).toList())
                .stream().collect(Collectors.toMap(OrderItem::getId, Function.identity()));
        Map<Long, Order> orderById = orders.findAllById(
                list.stream().map(ProductReview::getOrderId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Order::getId, Function.identity()));

        return list.stream().map(r -> {
            OrderItem it = itemById.get(r.getOrderItemId());
            Order o = orderById.get(r.getOrderId());
            return toDto(
                    r,
                    o != null ? o.getCode() : null,
                    it != null ? it.getProductSlug() : null,
                    it != null ? it.getProductName() : "Sản phẩm",
                    it != null ? it.getImageUrl() : null);
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<PendingReviewItemDto> pendingReviews(AuthUser user, String productSlug) {
        List<Order> completedOrders = orders.findByUserIdAndStatus(
                user.id(),
                OrderStatus.COMPLETED,
                PageRequest.of(0, 100, Sort.by(Sort.Direction.DESC, "completedAt", "id"))).getContent();
        if (completedOrders.isEmpty()) return List.of();

        List<Long> orderIds = completedOrders.stream().map(Order::getId).toList();
        Set<Long> reviewedItemIds = reviews.findByOrderIdIn(orderIds).stream()
                .map(ProductReview::getOrderItemId)
                .collect(Collectors.toSet());

        List<PendingReviewItemDto> pending = new ArrayList<>();
        for (Order o : completedOrders) {
            for (OrderItem it : o.getItems()) {
                if (reviewedItemIds.contains(it.getId())) continue;
                if (productSlug != null && !productSlug.isBlank() && !productSlug.equals(it.getProductSlug())) continue;
                pending.add(new PendingReviewItemDto(
                        it.getId(),
                        o.getCode(),
                        o.getCompletedAt() != null ? o.getCompletedAt() : o.getCreatedAt(),
                        it.getProductId(),
                        it.getProductSlug(),
                        it.getProductName(),
                        it.getVariantName(),
                        it.getImageUrl(),
                        it.getCategorySlug(),
                        it.getUnitPrice(),
                        it.getQuantity()));
            }
        }
        return pending;
    }

    @Transactional(readOnly = true)
    public void ensureCanUploadImage(AuthUser user) {
        if (pendingReviews(user, null).isEmpty()) {
            throw ApiException.forbidden("NO_ELIGIBLE_ORDER",
                    "Chỉ khách hàng có đơn hàng đã hoàn thành chờ đánh giá mới được tải ảnh đánh giá.");
        }
    }

    private static List<String> validateReviewImages(List<String> images) {
        if (images == null || images.isEmpty()) return List.of();
        List<String> clean = new ArrayList<>();
        for (String raw : images) {
            if (raw == null || raw.isBlank()) continue;
            String url = raw.trim();
            if (!url.startsWith("/uploads/") || url.contains("..") || url.contains("\\")) {
                throw ApiException.invalid("images", "Đường dẫn hình ảnh đánh giá không hợp lệ.");
            }
            clean.add(url);
        }
        return clean;
    }

    private void refreshProductRating(Long productId) {
        products.findByIdForUpdate(productId).or(() -> products.findById(productId)).ifPresent(product -> {
            List<ProductReview> all = reviews.findByProductIdOrderByCreatedAtDescIdDesc(productId);
            if (all.isEmpty()) {
                product.setRatingAvg(0.0);
                product.setReviewCount(0);
            } else {
                long sum = all.stream().mapToLong(ProductReview::getRating).sum();
                double avg = Math.round((sum * 10.0) / all.size()) / 10.0;
                product.setRatingAvg(avg);
                product.setReviewCount(all.size());
            }
        });
    }

    @Transactional(readOnly = true)
    public PageResponse<ReviewItemDto> adminList(String q, Integer rating, int page, int size) {
        int pg = Math.max(page, 0);
        int sz = Math.min(Math.max(size, 1), 50);
        Integer ratingFilter = (rating != null && rating >= 1 && rating <= 5) ? rating : null;
        String like = Texts.likeContains(q);
        Page<ProductReview> paged = reviews.searchAdmin(
                like,
                ratingFilter,
                PageRequest.of(pg, sz, Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        List<ProductReview> content = paged.getContent();
        if (content.isEmpty()) {
            return PageResponse.of(paged, r -> toDto(r, null, null, "Sản phẩm", null));
        }
        Map<Long, OrderItem> itemById = orderItems.findAllById(
                content.stream().map(ProductReview::getOrderItemId).toList())
                .stream().collect(Collectors.toMap(OrderItem::getId, Function.identity()));
        Map<Long, Order> orderById = orders.findAllById(
                content.stream().map(ProductReview::getOrderId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Order::getId, Function.identity()));
        return PageResponse.of(paged, r -> {
            OrderItem it = itemById.get(r.getOrderItemId());
            Order o = orderById.get(r.getOrderId());
            return toDto(
                    r,
                    o != null ? o.getCode() : null,
                    it != null ? it.getProductSlug() : null,
                    it != null ? it.getProductName() : "Sản phẩm",
                    it != null ? it.getImageUrl() : null);
        });
    }

    @Transactional
    public List<String> adminDelete(Long id) {
        ProductReview r = reviews.findById(id).orElseThrow(ApiException::notFound);
        Long productId = r.getProductId();
        List<String> images = r.imageList();
        reviews.delete(r);
        reviews.flush();
        refreshProductRating(productId);
        return images;
    }

    private static ReviewItemDto toDto(ProductReview r, String orderCode, String productSlug,
                                       String productName, String productImageUrl) {
        return new ReviewItemDto(
                r.getId(),
                r.getOrderItemId(),
                orderCode,
                r.getProductId(),
                productSlug,
                productName,
                productImageUrl,
                r.getAuthorName(),
                r.getRating(),
                r.getComment() == null ? "" : r.getComment(),
                r.getVariantName() == null ? "" : r.getVariantName(),
                r.imageList(),
                true,
                r.getCreatedAt());
    }
}
