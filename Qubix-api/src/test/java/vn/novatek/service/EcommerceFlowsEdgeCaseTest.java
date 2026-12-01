package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.AdjustReason;
import vn.novatek.dto.AdminDto.AdjustRequest;
import vn.novatek.dto.AdminDto.StocktakeRequest;
import vn.novatek.dto.AdminDto.TransitionRequest;
import vn.novatek.dto.CartDto.CartItemRequest;
import vn.novatek.dto.OrderDto.CreateOrderRequest;
import vn.novatek.dto.OrderDto.OrderItemDto;
import vn.novatek.dto.OrderDto.OrderResponse;
import vn.novatek.dto.OrderDto.ShippingAddress;
import vn.novatek.entity.*;
import vn.novatek.enums.*;
import vn.novatek.mapper.InventoryMapper;
import vn.novatek.mapper.OrderMapper;
import vn.novatek.repository.*;
import vn.novatek.security.AuthUser;

@ExtendWith(MockitoExtension.class)
class EcommerceFlowsEdgeCaseTest {

    @Mock private OrderRepository orderRepo;
    @Mock private OrderStatusHistoryRepository historyRepo;
    @Mock private PaymentEventRepository paymentEventRepo;
    @Mock private RefundRepository refundRepo;
    @Mock private OrderNoteRepository noteRepo;
    @Mock private ProductVariantRepository variantRepo;
    @Mock private ProductRepository productRepo;
    @Mock private UserRepository userRepo;
    @Mock private CartItemRepository cartRepo;
    @Mock private StockMovementRepository movementRepo;
    @Mock private OrderCodeGenerator codeGen;
    @Mock private OrderMapper orderMapper;
    @Mock private InventoryMapper inventoryMapper;
    @Mock private ApplicationEventPublisher events;
    @Mock private ProductReviewRepository reviewRepo;
    @Mock private OrderItemRepository orderItemRepo;

    private AppProperties props;
    private CatalogRules rules;
    private ProductSyncService productSync;
    private InventoryService inventoryService;
    private OrderService orderService;
    private OverdueOrderService overdueOrderService;
    private CartService cartService;
    private ReviewService reviewService;

    private AuthUser customerAuth;
    private AuthUser adminAuth;
    private User customerEntity;

    @BeforeEach
    void setUp() {
        props = new AppProperties(
                30_000L, 500_000L, 24, 3, 5, 8, 5, 15, 30,
                "http://localhost:5173", "./uploads",
                new AppProperties.Jwt("a".repeat(40), 120),
                new AppProperties.Mail(false, "no-reply@qubix.vn"),
                new AppProperties.Cors(List.of()),
                new AppProperties.Seed("admin@qubix.vn", "", false),
                new AppProperties.Store("Qubix", "1900 0000", "cskh@qubix.vn", "HCM", "VCB", "0123", "QUBIX")
        );
        rules = new CatalogRules();
        productSync = new ProductSyncService();
        inventoryService = new InventoryService(movementRepo, variantRepo, productSync, inventoryMapper, props);
        orderService = new OrderService(
                orderRepo, historyRepo, paymentEventRepo, refundRepo, noteRepo,
                variantRepo, productRepo, userRepo, cartRepo, inventoryService,
                rules, codeGen, orderMapper, props, events
        );
        overdueOrderService = new OverdueOrderService(orderRepo, orderService);
        cartService = new CartService(cartRepo, variantRepo, rules);
        reviewService = new ReviewService(reviewRepo, productRepo, orderRepo, orderItemRepo);

        customerAuth = new AuthUser(10L, "khach@qubix.vn", "Nguyễn Văn Khách", Role.CUSTOMER);
        adminAuth = new AuthUser(1L, "admin@qubix.vn", "Quản trị viên", Role.ADMIN);
        customerEntity = new User();
        customerEntity.setId(10L);
        customerEntity.setFullName("Nguyễn Văn Khách");
        customerEntity.setEmail("khach@qubix.vn");
        customerEntity.setRole(Role.CUSTOMER);
    }

    private ProductVariant activeVariant(Long variantId, String sku, long price, Long promoPrice, int stock) {
        Category root = new Category();
        root.setId(1L);
        root.setSlug("phu-kien");
        root.setStatus(CatalogStatus.ACTIVE);

        Category child = new Category();
        child.setId(2L);
        child.setSlug("ban-phim");
        child.setParent(root);
        child.setStatus(CatalogStatus.ACTIVE);

        Brand brand = new Brand();
        brand.setId(3L);
        brand.setStatus(CatalogStatus.ACTIVE);

        Product p = new Product();
        p.setId(100L + variantId);
        p.setName("Sản phẩm " + sku);
        p.setSlug("sp-" + sku.toLowerCase());
        p.setCategory(child);
        p.setBrand(brand);
        p.setStatus(CatalogStatus.ACTIVE);

        ProductVariant v = new ProductVariant();
        v.setId(variantId);
        v.setProduct(p);
        v.setSku(sku);
        v.setName("Bản tiêu chuẩn");
        v.setPrice(price);
        v.setPromoPrice(promoPrice);
        v.setStock(stock);
        v.setStatus(CatalogStatus.ACTIVE);

        p.setVariants(new ArrayList<>(List.of(v)));
        productSync.refresh(p);
        return v;
    }

    private void stubOrderMapperPassthrough() {
        lenient().when(orderMapper.toResponse(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            List<OrderItemDto> items = o.getItems().stream()
                    .map(it -> new OrderItemDto(it.getVariantId(), it.getProductSlug(), it.getProductName(),
                            it.getVariantName(), it.getColorName(), it.getSku(), it.getImageUrl(),
                            it.getCategorySlug(), it.getUnitPrice(), it.getQuantity(), it.getLineTotal()))
                    .toList();
            return new OrderResponse(o.getCode(), o.getStatus(), o.getPaymentStatus(), o.getPaymentMethod(),
                    o.getCreatedAt(), o.getPaymentDueAt(), o.getGoodsAmount(), o.getShippingFee(),
                    o.getTotalAmount(), o.getCustomerNote(), null, items, o.getCancelReason(), null);
        });
    }

    // =========================================================================
    // 1. GIỎ HÀNG GỘP PHIÊN (CART MERGE) & TỒN KHO BIÊN
    // =========================================================================

    @Test
    void cartMergeCapsCombinedQuantityToActualStockAndSkipsUnsellableAndClampsStaleAccountItems() {
        ProductVariant vMerge = activeVariant(11L, "KB-01", 1_500_000L, 1_290_000L, 5);
        ProductVariant vHidden = activeVariant(12L, "KB-HIDDEN", 900_000L, null, 10);
        vHidden.getProduct().getCategory().getParent().setStatus(CatalogStatus.HIDDEN); // danh mục cha bị ẩn
        ProductVariant vStale = activeVariant(13L, "MS-STALE", 600_000L, null, 2);

        // Giỏ tài khoản đang có sẵn: KB-01 (qty=4, stock=5) và MS-STALE (qty=6 từ hôm trước, nay stock giảm còn 2)
        CartItem existingMerge = new CartItem();
        existingMerge.setUserId(10L);
        existingMerge.setVariant(vMerge);
        existingMerge.setQuantity(4);

        CartItem existingStale = new CartItem();
        existingStale.setUserId(10L);
        existingStale.setVariant(vStale);
        existingStale.setQuantity(6);

        List<CartItem> dbItems = new ArrayList<>(List.of(existingMerge, existingStale));

        when(variantRepo.findByIdIn(anyCollection())).thenReturn(List.of(vMerge, vHidden));
        when(cartRepo.findByUserIdAndVariantId(10L, 11L)).thenReturn(Optional.of(existingMerge));
        when(cartRepo.findByUserIdOrderByIdAsc(10L)).thenAnswer(inv -> List.copyOf(dbItems));

        // Giỏ khách gửi lên bị trùng dòng KB-01 (2 + 2 = 4) + mục danh mục cha đã ẩn
        var response = cartService.merge(10L, List.of(
                new CartItemRequest(11L, 2),
                new CartItemRequest(11L, 2),
                new CartItemRequest(12L, 3)
        ));

        // 4 (cũ) + 4 (tạm) = 8 -> phải bị chặn trần đúng bằng tồn kho thực tế = 5!
        assertEquals(5, existingMerge.getQuantity());
        // Mục cũ trong giỏ tài khoản có qty=6 nhưng tồn kho còn 2 -> hạ về 2 trong DB!
        assertEquals(2, existingStale.getQuantity());
        // Mục danh mục cha bị ẩn không được chèn vào giỏ
        assertEquals(2, response.items().size());
        assertEquals(1_290_000L, response.items().get(0).unitPrice());
        assertEquals(1_500_000L, response.items().get(0).listPrice());
    }

    // =========================================================================
    // 2. ĐẶT HÀNG: TÍNH LẠI GIÁ TỪ CSDL, TRỪ KHO NGUYÊN TỬ & GHI NHẬT KÝ KHO
    // =========================================================================

    @Test
    void orderCreateRecomputesServerPricesAppliesFreeShippingDecrementsStockAndLogsMovement() {
        stubOrderMapperPassthrough();
        // v1 có khuyến mãi hợp lệ (promo < price): lấy 450.000
        ProductVariant v1 = activeVariant(21L, "MOUSE-PRO", 550_000L, 450_000L, 3);
        // v2 có promoPrice >= price (dữ liệu nhiễu): phải bỏ qua promoPrice và lấy đúng price = 200.000
        ProductVariant v2 = activeVariant(22L, "PAD-XL", 200_000L, 250_000L, 2);

        when(variantRepo.lockAllByIdIn(Set.of(21L, 22L))).thenReturn(List.of(v1, v2));
        when(userRepo.getReferenceById(10L)).thenReturn(customerEntity);
        when(codeGen.next()).thenReturn("QBX-20261126-001");
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(501L);
            return o;
        });

        ShippingAddress addr = new ShippingAddress("Nguyễn Văn Khách", "0901234567", "TP.HCM", "Quận 1", "P. Bến Nghé", "12 Lê Lợi");
        CreateOrderRequest req = new CreateOrderRequest(
                List.of(new CartItemRequest(21L, 3), new CartItemRequest(22L, 1)),
                addr,
                PaymentMethod.BANK_TRANSFER,
                "Giao giờ hành chính"
        );

        OrderResponse res = orderService.create(customerAuth, req);

        // Tiền hàng = 3 * 450.000 + 1 * 200.000 = 1.550.000 (>= 500.000 nên miễn phí ship = 0)
        assertEquals(1_550_000L, res.subtotal());
        assertEquals(0L, res.shippingFee());
        assertEquals(1_550_000L, res.totalAmount());
        assertNotNull(res.paymentDeadline());

        // Tồn kho v1: 3 -> 0 (inStock sản phẩm cha tự chuyển thành false), v2: 2 -> 1
        assertEquals(0, v1.getStock());
        assertFalse(v1.getProduct().isInStock());
        assertEquals(1, v2.getStock());
        assertTrue(v2.getProduct().isInStock());

        // Kiểm tra nhật ký biến động tồn kho chính xác từng con số
        ArgumentCaptor<StockMovement> mvCaptor = ArgumentCaptor.forClass(StockMovement.class);
        verify(movementRepo, times(2)).save(mvCaptor.capture());
        StockMovement m1 = mvCaptor.getAllValues().get(0);
        assertEquals(MovementType.ORDER, m1.getType());
        assertEquals(3, m1.getQtyBefore());
        assertEquals(-3, m1.getQtyChange());
        assertEquals(0, m1.getQtyAfter());
        assertEquals("QBX-20261126-001", m1.getOrderCode());

        // Xóa các SKU đã đặt khỏi giỏ hàng
        verify(cartRepo).deleteByUserAndVariants(10L, Set.of(21L, 22L));
    }

    @Test
    void orderCreateChargesShippingBelowThresholdAndRejectsExceedingStockWithoutSideEffects() {
        stubOrderMapperPassthrough();
        ProductVariant v = activeVariant(31L, "CABLE-C", 150_000L, null, 2);
        when(variantRepo.lockAllByIdIn(Set.of(31L))).thenReturn(List.of(v));

        ShippingAddress addr = new ShippingAddress("Khách", "0901234567", "Hà Nội", "Cầu Giấy", "Dịch Vọng", "1 Xuân Thủy");

        // Đặt 3 cái khi kho chỉ còn 2 -> ném 409 STOCK_CONFLICT, không trừ kho, không lưu đơn
        ApiException conflict = assertThrows(ApiException.class, () ->
                orderService.create(customerAuth, new CreateOrderRequest(
                        List.of(new CartItemRequest(31L, 3)), addr, PaymentMethod.COD, null))
        );
        assertEquals(409, conflict.getStatus().value());
        assertEquals(2, v.getStock());
        verify(orderRepo, never()).save(any());
        verify(movementRepo, never()).save(any());

        // Đặt 2 cái (= 300.000 < ngưỡng 500.000) -> tính phí ship 30.000 => tổng 330.000
        when(userRepo.getReferenceById(10L)).thenReturn(customerEntity);
        when(codeGen.next()).thenReturn("QBX-20261126-002");
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(502L);
            return o;
        });

        OrderResponse ok = orderService.create(customerAuth, new CreateOrderRequest(
                List.of(new CartItemRequest(31L, 2)), addr, PaymentMethod.COD, null));
        assertEquals(300_000L, ok.subtotal());
        assertEquals(30_000L, ok.shippingFee());
        assertEquals(330_000L, ok.totalAmount());
    }

    // =========================================================================
    // 3. HỦY ĐƠN, TỰ HỦY ĐƠN QUÁ HẠN, HOÀN KHO ĐÚNG 1 LẦN & GHI NHẬT KÝ
    // =========================================================================

    @Test
    void customerCancelRestoresStockUpdatesProductInStockWritesCancelMovementAndBlocksRepeatedCancel() {
        stubOrderMapperPassthrough();
        ProductVariant v = activeVariant(41L, "LAP-AIR", 22_000_000L, null, 0);
        assertFalse(v.getProduct().isInStock());

        Order order = new Order();
        order.setId(600L);
        order.setCode("QBX-600");
        order.setUser(customerEntity);
        order.setStatus(OrderStatus.PENDING_CONFIRMATION);
        order.setPaymentMethod(PaymentMethod.COD);
        order.setPaymentStatus(PaymentStatus.UNPAID);
        order.setTotalAmount(22_000_000L);
        OrderItem item = new OrderItem();
        item.setId(6001L);
        item.setVariantId(41L);
        item.setProductId(v.getProduct().getId());
        item.setQuantity(2);
        item.setUnitPrice(22_000_000L);
        item.setLineTotal(44_000_000L);
        order.addItem(item);

        when(orderRepo.findByCodeAndUserIdForUpdate("QBX-600", 10L)).thenReturn(Optional.of(order));
        when(variantRepo.lockAllByIdIn(List.of(41L))).thenReturn(List.of(v));
        when(historyRepo.findByOrderIdOrderByCreatedAtAscIdAsc(600L)).thenReturn(List.of());

        orderService.cancelMine(customerAuth, "QBX-600", "Đổi ý chọn mẫu khác");

        assertEquals(OrderStatus.CANCELLED, order.getStatus());
        assertTrue(order.isStockRestored());
        assertEquals(2, v.getStock());
        assertTrue(v.getProduct().isInStock());

        ArgumentCaptor<StockMovement> mvCaptor = ArgumentCaptor.forClass(StockMovement.class);
        verify(movementRepo, times(1)).save(mvCaptor.capture());
        StockMovement mv = mvCaptor.getValue();
        assertEquals(MovementType.CANCEL, mv.getType());
        assertEquals(0, mv.getQtyBefore());
        assertEquals(2, mv.getQtyChange());
        assertEquals(2, mv.getQtyAfter());
        assertEquals("QBX-600", mv.getOrderCode());
        assertEquals("Hủy đơn QBX-600", mv.getReason());

        // Gọi hủy lần 2 phải bị từ chối và tuyệt đối không cộng kho thêm lần nữa
        assertThrows(ApiException.class, () -> orderService.cancelMine(customerAuth, "QBX-600", "Hủy lần 2"));
        assertEquals(2, v.getStock());
        verify(movementRepo, times(1)).save(any());
    }

    @Test
    void overdueBankTransferJobCancelsExpiredUnpaidOrderButSkipsOrderJustConfirmedPaid() {
        ProductVariant v = activeVariant(51L, "HUB-USB", 800_000L, null, 1);

        Order expiredUnpaid = new Order();
        expiredUnpaid.setId(701L);
        expiredUnpaid.setCode("QBX-701");
        expiredUnpaid.setUser(customerEntity);
        expiredUnpaid.setStatus(OrderStatus.PENDING_CONFIRMATION);
        expiredUnpaid.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        expiredUnpaid.setPaymentStatus(PaymentStatus.UNPAID);
        expiredUnpaid.setPaymentDueAt(Instant.now().minus(10, ChronoUnit.MINUTES));
        OrderItem it = new OrderItem();
        it.setVariantId(51L);
        it.setProductId(v.getProduct().getId());
        it.setQuantity(3);
        expiredUnpaid.addItem(it);

        when(orderRepo.findByIdForUpdate(701L)).thenReturn(Optional.of(expiredUnpaid));
        when(variantRepo.lockAllByIdIn(List.of(51L))).thenReturn(List.of(v));

        assertTrue(overdueOrderService.cancelIfStillOverdue(701L));
        assertEquals(OrderStatus.CANCELLED, expiredUnpaid.getStatus());
        assertEquals("Quá hạn thanh toán", expiredUnpaid.getCancelReason());
        assertEquals(4, v.getStock());

        // Tình huống tranh chấp: Admin vừa bấm xác nhận PAID trước khi job khóa dòng
        Order justPaid = new Order();
        justPaid.setId(702L);
        justPaid.setCode("QBX-702");
        justPaid.setUser(customerEntity);
        justPaid.setStatus(OrderStatus.CONFIRMED);
        justPaid.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        justPaid.setPaymentStatus(PaymentStatus.PAID);
        justPaid.setPaymentDueAt(Instant.now().minus(5, ChronoUnit.MINUTES));
        when(orderRepo.findByIdForUpdate(702L)).thenReturn(Optional.of(justPaid));

        assertFalse(overdueOrderService.cancelIfStillOverdue(702L));
        assertEquals(OrderStatus.CONFIRMED, justPaid.getStatus());
    }

    // =========================================================================
    // 4. ĐỐI SOÁT CHUYỂN KHOẢN & QUY TRÌNH HOÀN TIỀN (REFUND)
    // =========================================================================

    @Test
    void bankTransferReconciliationBlocksUnpaidPackingCreatesRefundOnPaidCancelAndCompletesRefundOnce() {
        ProductVariant v = activeVariant(61L, "LAP-PRO", 30_000_000L, null, 5);

        Order order = new Order();
        order.setId(800L);
        order.setCode("QBX-800");
        order.setUser(customerEntity);
        order.setStatus(OrderStatus.CONFIRMED);
        order.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        order.setPaymentStatus(PaymentStatus.UNPAID);
        order.setGoodsAmount(30_000_000L);
        order.setTotalAmount(30_000_000L);
        OrderItem item = new OrderItem();
        item.setVariantId(61L);
        item.setProductId(v.getProduct().getId());
        item.setQuantity(1);
        order.addItem(item);

        when(orderRepo.findByIdForUpdate(800L)).thenReturn(Optional.of(order));
        lenient().when(historyRepo.findByOrderIdOrderByCreatedAtAscIdAsc(800L)).thenReturn(List.of());
        lenient().when(paymentEventRepo.findByOrderIdOrderByCreatedAtAscIdAsc(800L)).thenReturn(List.of());
        lenient().when(noteRepo.findByOrderIdOrderByCreatedAtAscIdAsc(800L)).thenReturn(List.of());

        // 1. Chưa xác nhận thanh toán thì KHÔNG được chuyển sang PACKING
        ApiException unpaidPack = assertThrows(ApiException.class, () ->
                orderService.transition(800L, new TransitionRequest(OrderStatus.PACKING, null, null, null, null, null), adminAuth)
        );
        assertEquals("PAYMENT_REQUIRED", unpaidPack.getCode());

        // 2. Admin đối soát xác nhận đã nhận tiền chuyển khoản -> PAID
        orderService.confirmPayment(800L, "Đã nhận sao kê VCB #998811", adminAuth);
        assertEquals(PaymentStatus.PAID, order.getPaymentStatus());

        // Xác nhận thanh toán lần 2 phải bị từ chối
        ApiException dupConfirm = assertThrows(ApiException.class, () ->
                orderService.confirmPayment(800L, "Bấm nhầm lần 2", adminAuth)
        );
        assertEquals("PAYMENT_NOT_CONFIRMABLE", dupConfirm.getCode());

        // 3. Sau khi PAID, chuyển sang PACKING hợp lệ
        orderService.transition(800L, new TransitionRequest(OrderStatus.PACKING, OrderStatus.CONFIRMED, null, null, null, null), adminAuth);
        assertEquals(OrderStatus.PACKING, order.getStatus());

        // 4. Admin hủy đơn đã PAID mà không nhập lý do -> lỗi 422 VALIDATION_ERROR
        assertThrows(ApiException.class, () ->
                orderService.transition(800L, new TransitionRequest(OrderStatus.CANCELLED, null, "   ", null, null, null), adminAuth)
        );

        // 5. Admin hủy đơn đã PAID có lý do -> hoàn kho + tự động tạo bản ghi Refund PENDING
        Refund[] storedRefund = new Refund[1];
        when(variantRepo.lockAllByIdIn(List.of(61L))).thenReturn(List.of(v));
        when(refundRepo.findByOrderId(800L)).thenAnswer(inv -> Optional.ofNullable(storedRefund[0]));
        when(refundRepo.save(any(Refund.class))).thenAnswer(inv -> {
            storedRefund[0] = inv.getArgument(0);
            return storedRefund[0];
        });

        orderService.transition(800L, new TransitionRequest(
                OrderStatus.CANCELLED, OrderStatus.PACKING, "Khách đổi sang bản RAM 32GB", null, null, null), adminAuth);

        assertEquals(OrderStatus.CANCELLED, order.getStatus());
        assertEquals(6, v.getStock());
        assertNotNull(storedRefund[0]);
        assertEquals(RefundStatus.PENDING, storedRefund[0].getStatus());
        assertEquals(30_000_000L, storedRefund[0].getAmount());

        // Không thể xác nhận thanh toán trên đơn đã hủy
        order.setPaymentStatus(PaymentStatus.UNPAID);
        assertThrows(ApiException.class, () -> orderService.confirmPayment(800L, "Thử xác nhận đơn hủy", adminAuth));
        order.setPaymentStatus(PaymentStatus.PAID);

        // 6. Admin hoàn tất hoàn tiền -> Refund COMPLETED & Order PaymentStatus = REFUNDED
        orderService.completeRefund(800L, "Đã chuyển khoản hoàn lại khách", adminAuth);
        assertEquals(RefundStatus.COMPLETED, storedRefund[0].getStatus());
        assertEquals(PaymentStatus.REFUNDED, order.getPaymentStatus());

        // Bấm hoàn tiền lần 2 phải bị chặn
        ApiException dupRefund = assertThrows(ApiException.class, () ->
                orderService.completeRefund(800L, "Hoàn lần 2", adminAuth)
        );
        assertEquals("REFUND_PROCESSED", dupRefund.getCode());
    }

    // =========================================================================
    // 5. KIỂM KÊ KHO, ĐIỀU CHỈNH KHO & XÓA ĐÁNH GIÁ CẬP NHẬT ĐIỂM SAO
    // =========================================================================

    @Test
    void inventoryAdjustAndStocktakePreventNegativeStockAndReviewDeleteRecalculatesRating() {
        ProductVariant v = activeVariant(71L, "BAG-15", 790_000L, null, 4);
        when(variantRepo.lockAllByIdIn(List.of(71L))).thenReturn(List.of(v));

        // Trừ quá số lượng hiện có -> bị chặn, tồn kho giữ nguyên 4
        assertThrows(ApiException.class, () ->
                inventoryService.adjust(71L, new AdjustRequest(-5, AdjustReason.DAMAGED, "Hỏng kho"), Actor.of(adminAuth))
        );
        assertEquals(4, v.getStock());

        // Kiểm kê thực tế còn 0 -> tồn kho về 0, inStock sản phẩm cha về false, ghi nhật ký COUNT
        inventoryService.stocktake(71L, new StocktakeRequest(0, "Kiểm kê cuối kỳ"), Actor.of(adminAuth));
        assertEquals(0, v.getStock());
        assertFalse(v.getProduct().isInStock());

        // Xóa đánh giá cuối cùng của sản phẩm -> ratingAvg về 0.0 và reviewCount về 0
        Product p = v.getProduct();
        p.setRatingAvg(4.5);
        p.setReviewCount(2);

        ProductReview r1 = new ProductReview();
        r1.setId(901L);
        r1.setProductId(p.getId());
        r1.setRating(5);
        r1.setImageList(List.of("/uploads/rv1.jpg"));

        ProductReview r2 = new ProductReview();
        r2.setId(902L);
        r2.setProductId(p.getId());
        r2.setRating(4);

        when(reviewRepo.findById(901L)).thenReturn(Optional.of(r1));
        when(productRepo.findByIdForUpdate(p.getId())).thenReturn(Optional.of(p));
        when(reviewRepo.findByProductIdOrderByCreatedAtDescIdDesc(p.getId())).thenReturn(List.of(r2));

        List<String> deletedImgs = reviewService.adminDelete(901L);
        assertEquals(List.of("/uploads/rv1.jpg"), deletedImgs);
        assertEquals(4.0, p.getRatingAvg());
        assertEquals(1, p.getReviewCount());

        // Xóa nốt đánh giá còn lại -> về 0.0 / 0
        when(reviewRepo.findById(902L)).thenReturn(Optional.of(r2));
        when(reviewRepo.findByProductIdOrderByCreatedAtDescIdDesc(p.getId())).thenReturn(List.of());
        reviewService.adminDelete(902L);
        assertEquals(0.0, p.getRatingAvg());
        assertEquals(0, p.getReviewCount());
    }
}
