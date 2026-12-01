package vn.novatek.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.novatek.common.ApiException;
import vn.novatek.dto.ReviewDto;
import vn.novatek.entity.Order;
import vn.novatek.entity.OrderItem;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductReview;
import vn.novatek.entity.User;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.Role;
import vn.novatek.repository.OrderItemRepository;
import vn.novatek.repository.OrderRepository;
import vn.novatek.repository.ProductRepository;
import vn.novatek.repository.ProductReviewRepository;
import vn.novatek.security.AuthUser;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    @Mock
    private ProductReviewRepository reviewRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderItemRepository orderItemRepository;

    private ReviewService reviewService;
    private AuthUser authUser;

    @BeforeEach
    void setUp() {
        reviewService = new ReviewService(
                reviewRepository,
                productRepository,
                orderRepository,
                orderItemRepository
        );
        authUser = new AuthUser(1L, "gg@novatek.vn", "Nguyễn Minh", Role.CUSTOMER);
    }

    @Test
    void rejectsReviewWhenOrderIsNotCompleted() {
        User user = new User();
        user.setId(1L);
        Order order = new Order();
        order.setId(10L);
        order.setCode("NVT-01");
        order.setUser(user);
        order.setStatus(OrderStatus.SHIPPING);

        OrderItem item = new OrderItem();
        item.setId(100L);
        item.setOrder(order);
        item.setProductId(5L);
        item.setProductName("Air75");

        when(orderItemRepository.findById(100L)).thenReturn(Optional.of(item));

        ApiException ex = assertThrows(ApiException.class, () ->
                reviewService.create(authUser, new ReviewDto.CreateReviewRequest(100L, 5, "Tốt", List.of()))
        );
        assertEquals("ORDER_NOT_COMPLETED", ex.getCode());
    }

    @Test
    void rejectsDuplicateReviewForSameOrderItem() {
        User user = new User();
        user.setId(1L);
        Order order = new Order();
        order.setId(10L);
        order.setCode("NVT-01");
        order.setUser(user);
        order.setStatus(OrderStatus.COMPLETED);

        OrderItem item = new OrderItem();
        item.setId(100L);
        item.setOrder(order);
        item.setProductId(5L);
        item.setProductName("Air75");

        when(orderItemRepository.findById(100L)).thenReturn(Optional.of(item));
        when(reviewRepository.existsByOrderItemId(100L)).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () ->
                reviewService.create(authUser, new ReviewDto.CreateReviewRequest(100L, 5, "Tốt", List.of()))
        );
        assertEquals("ALREADY_REVIEWED", ex.getCode());
    }

    @Test
    void createsVerifiedPurchaseReviewAndUpdatesProductRating() {
        User user = new User();
        user.setId(1L);
        Order order = new Order();
        order.setId(10L);
        order.setCode("NVT-01");
        order.setUser(user);
        order.setStatus(OrderStatus.COMPLETED);

        OrderItem item = new OrderItem();
        item.setId(100L);
        item.setOrder(order);
        item.setProductId(5L);
        item.setProductSlug("air75");
        item.setProductName("Air75");
        item.setVariantName("Đen / Brown Switch");

        Product product = new Product();
        product.setId(5L);
        product.setName("Air75");
        product.setSlug("air75");

        when(orderItemRepository.findById(100L)).thenReturn(Optional.of(item));
        when(reviewRepository.existsByOrderItemId(100L)).thenReturn(false);
        when(reviewRepository.save(any(ProductReview.class))).thenAnswer(inv -> {
            ProductReview r = inv.getArgument(0);
            r.setId(999L);
            return r;
        });

        ProductReview savedReview = new ProductReview();
        savedReview.setId(999L);
        savedReview.setRating(5);
        savedReview.setComment("Quá tuyệt vời");
        when(productRepository.findById(5L)).thenReturn(Optional.of(product));
        when(reviewRepository.findByProductIdOrderByCreatedAtDescIdDesc(5L)).thenReturn(List.of(savedReview));

        ReviewDto.ReviewItemDto result = reviewService.create(
                authUser,
                new ReviewDto.CreateReviewRequest(100L, 5, "Quá tuyệt vời", List.of("/uploads/r1.jpg"))
        );

        assertEquals(999L, result.id());
        assertEquals(5, result.rating());
        assertEquals("Đen / Brown Switch", result.variantName());
        assertTrue(result.verifiedPurchase());
        assertEquals(5.0, product.getRatingAvg());
        assertEquals(1, product.getReviewCount());
    }
}
