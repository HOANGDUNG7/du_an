package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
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
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.CartDto.CartItemRequest;
import vn.novatek.dto.OrderDto.CreateOrderRequest;
import vn.novatek.dto.OrderDto.OrderResponse;
import vn.novatek.dto.OrderDto.ShippingAddress;
import vn.novatek.dto.VoucherDto.VoucherRequest;
import vn.novatek.entity.*;
import vn.novatek.enums.*;
import vn.novatek.mapper.InventoryMapper;
import vn.novatek.mapper.OrderMapper;
import vn.novatek.repository.*;
import vn.novatek.security.AuthUser;

@ExtendWith(MockitoExtension.class)
class VoucherServiceTest {

    @Mock private VoucherRepository voucherRepo;
    @Mock private VoucherUsageRepository usageRepo;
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

    private VoucherService voucherService;
    private AppProperties props;

    @BeforeEach
    void setUp() {
        voucherService = new VoucherService(voucherRepo, usageRepo);
        props = new AppProperties(
                30_000L, 500_000L, 24, 3, 5, 8, 5, 15, 30,
                "http://localhost:5173", "./uploads",
                new AppProperties.Jwt("a".repeat(40), 120),
                new AppProperties.Mail(false, "no-reply@qubix.vn"),
                new AppProperties.Cors(List.of()),
                new AppProperties.Seed("admin@qubix.vn", "", false),
                new AppProperties.Store("Qubix", "1900 0000", "cskh@qubix.vn", "HCM", "VCB", "0123", "QUBIX")
        );
    }

    @Test
    void calculatesPercentWithCapAndFixedNeverExceedsGoodsAmount() {
        Voucher pct = new Voucher();
        pct.setDiscountType(DiscountType.PERCENT);
        pct.setDiscountValue(10);
        pct.setMaxDiscountAmount(500_000L);
        assertEquals(500_000L, VoucherService.calculateDiscount(pct, 10_000_000L));
        assertEquals(200_000L, VoucherService.calculateDiscount(pct, 2_000_000L));

        Voucher fixed = new Voucher();
        fixed.setDiscountType(DiscountType.FIXED);
        fixed.setDiscountValue(300_000L);
        assertEquals(200_000L, VoucherService.calculateDiscount(fixed, 200_000L));
        assertEquals(300_000L, VoucherService.calculateDiscount(fixed, 800_000L));
    }

    @Test
    void rejectsExpiredExhaustedBelowMinOrderAndPerUserLimitExceeded() {
        Voucher v = new Voucher();
        v.setId(1L);
        v.setCode("QUBIX10");
        v.setName("Giảm 10%");
        v.setDiscountType(DiscountType.PERCENT);
        v.setDiscountValue(10);
        v.setMinOrderAmount(1_000_000L);
        v.setUsageLimit(5);
        v.setUsedCount(0);
        v.setPerUserLimit(1);
        v.setActive(true);
        when(voucherRepo.findByCodeIgnoreCase("QUBIX10")).thenReturn(Optional.of(v));

        // Chưa đủ đơn tối thiểu
        assertEquals("VOUCHER_MIN_ORDER",
                assertThrows(ApiException.class, () -> voucherService.preview(10L, "qubix10", 500_000L)).getCode());

        // Đã hết lượt dùng của tài khoản
        when(usageRepo.countByVoucherIdAndUserIdAndRestoredFalse(1L, 10L)).thenReturn(1L);
        assertEquals("VOUCHER_USER_LIMIT",
                assertThrows(ApiException.class, () -> voucherService.preview(10L, "QUBIX10", 2_000_000L)).getCode());

        // Hết tổng lượt
        v.setUsedCount(5);
        assertEquals("VOUCHER_EXHAUSTED",
                assertThrows(ApiException.class, () -> voucherService.preview(10L, "QUBIX10", 2_000_000L)).getCode());

        // Hết hạn
        v.setUsedCount(0);
        v.setEndsAt(Instant.now().minus(1, ChronoUnit.HOURS));
        assertEquals("VOUCHER_EXPIRED",
                assertThrows(ApiException.class, () -> voucherService.preview(10L, "QUBIX10", 2_000_000L)).getCode());
    }

    @Test
    void orderCreateRedeemsWithLockAndOrderCancelRestoresUsageIdempotently() {
        ProductSyncService sync = new ProductSyncService();
        InventoryService inventory = new InventoryService(movementRepo, variantRepo, sync, inventoryMapper, props);
        OrderService orderService = new OrderService(
                orderRepo, historyRepo, paymentEventRepo, refundRepo, noteRepo,
                variantRepo, productRepo, userRepo, cartRepo, inventory,
                new CatalogRules(), codeGen, orderMapper, props, events);
        orderService.setVoucherService(voucherService);

        Voucher v = new Voucher();
        v.setId(50L);
        v.setCode("QUBIX10");
        v.setName("Giảm 10% tối đa 500K");
        v.setDiscountType(DiscountType.PERCENT);
        v.setDiscountValue(10);
        v.setMaxDiscountAmount(500_000L);
        v.setMinOrderAmount(2_000_000L);
        v.setUsageLimit(10);
        v.setUsedCount(2);
        v.setPerUserLimit(1);
        v.setActive(true);

        Category cat = new Category();
        cat.setSlug("laptop");
        cat.setStatus(CatalogStatus.ACTIVE);
        Brand br = new Brand();
        br.setStatus(CatalogStatus.ACTIVE);
        Product p = new Product();
        p.setId(1L);
        p.setName("Laptop Qubix");
        p.setSlug("laptop-qubix");
        p.setCategory(cat);
        p.setBrand(br);
        p.setStatus(CatalogStatus.ACTIVE);
        ProductVariant pv = new ProductVariant();
        pv.setId(10L);
        pv.setProduct(p);
        pv.setSku("LAP-10");
        pv.setName("16GB");
        pv.setPrice(10_000_000L);
        pv.setStock(3);
        pv.setStatus(CatalogStatus.ACTIVE);
        p.setVariants(new ArrayList<>(List.of(pv)));

        User u = new User();
        u.setId(7L);
        AuthUser auth = new AuthUser(7L, "k@qubix.vn", "Khách", Role.CUSTOMER);

        Order[] savedOrder = new Order[1];
        VoucherUsage[] savedUsage = new VoucherUsage[1];

        when(variantRepo.lockAllByIdIn(Set.of(10L))).thenReturn(List.of(pv));
        when(variantRepo.lockAllByIdIn(List.of(10L))).thenReturn(List.of(pv));
        when(userRepo.getReferenceById(7L)).thenReturn(u);
        when(codeGen.next()).thenReturn("QBX-VC-001");
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(888L);
            savedOrder[0] = o;
            return o;
        });
        when(voucherRepo.findByCodeIgnoreCaseForUpdate("QUBIX10")).thenReturn(Optional.of(v));
        when(usageRepo.countByVoucherIdAndUserIdAndRestoredFalse(50L, 7L)).thenReturn(0L);
        when(usageRepo.save(any(VoucherUsage.class))).thenAnswer(inv -> {
            savedUsage[0] = inv.getArgument(0);
            return savedUsage[0];
        });
        when(orderMapper.toResponse(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            return new OrderResponse(o.getCode(), o.getStatus(), o.getPaymentStatus(), o.getPaymentMethod(),
                    o.getCreatedAt(), o.getPaymentDueAt(), o.getGoodsAmount(), o.getVoucherCode(),
                    o.getDiscountAmount(), o.getShippingFee(), o.getTotalAmount(), o.getCustomerNote(),
                    null, List.of(), o.getCancelReason(), null);
        });

        OrderResponse created = orderService.create(auth, new CreateOrderRequest(
                List.of(new CartItemRequest(10L, 1)),
                new ShippingAddress("Khách", "0901234567", "HCM", "Q1", "P1", "12 Le Loi"),
                PaymentMethod.COD,
                null,
                "qubix10"
        ));

        // 10.000.000 - 500.000 (trần giảm 10%) = 9.500.000 (>= 500.000 nên freeship)
        assertEquals("QUBIX10", created.voucherCode());
        assertEquals(500_000L, created.discountAmount());
        assertEquals(9_500_000L, created.totalAmount());
        assertEquals(3, v.getUsedCount());
        assertNotNull(savedUsage[0]);
        assertFalse(savedUsage[0].isRestored());

        // Khách hủy đơn -> hoàn tồn kho VÀ hoàn đúng 1 lượt dùng voucher (3 -> 2)
        when(orderRepo.findByCodeAndUserIdForUpdate("QBX-VC-001", 7L)).thenReturn(Optional.of(savedOrder[0]));
        when(usageRepo.findByOrderId(888L)).thenReturn(Optional.of(savedUsage[0]));
        when(voucherRepo.findByIdForUpdate(50L)).thenReturn(Optional.of(v));
        when(historyRepo.findByOrderIdOrderByCreatedAtAscIdAsc(888L)).thenReturn(List.of());

        orderService.cancelMine(auth, "QBX-VC-001", "Đổi ý");
        assertEquals(2, v.getUsedCount());
        assertTrue(savedUsage[0].isRestored());

        // Gọi restore lần 2 (idempotent) không bao giờ giảm thêm
        voucherService.restoreForOrder(888L);
        assertEquals(2, v.getUsedCount());

        // Sau khi hủy đơn (restored=true), cùng tài khoản có perUserLimit=1 vẫn được áp lại mã ở đơn mới
        when(voucherRepo.findByCodeIgnoreCase("QUBIX10")).thenReturn(Optional.of(v));
        when(usageRepo.countByVoucherIdAndUserIdAndRestoredFalse(50L, 7L)).thenReturn(0L);
        assertEquals(500_000L, voucherService.preview(7L, "QUBIX10", 10_000_000L).discountAmount());
    }

    @Test
    void shippingFeeRecalculatesWhenVoucherDropsNetGoodsBelowFreeThreshold() {
        ProductSyncService sync = new ProductSyncService();
        InventoryService inventory = new InventoryService(movementRepo, variantRepo, sync, inventoryMapper, props);
        OrderService orderService = new OrderService(
                orderRepo, historyRepo, paymentEventRepo, refundRepo, noteRepo,
                variantRepo, productRepo, userRepo, cartRepo, inventory,
                new CatalogRules(), codeGen, orderMapper, props, events);
        orderService.setVoucherService(voucherService);

        Voucher welcome = new Voucher();
        welcome.setId(51L);
        welcome.setCode("WELCOME100K");
        welcome.setName("Giảm 100K");
        welcome.setDiscountType(DiscountType.FIXED);
        welcome.setDiscountValue(100_000L);
        welcome.setMinOrderAmount(500_000L);
        welcome.setUsageLimit(100);
        welcome.setUsedCount(0);
        welcome.setPerUserLimit(1);
        welcome.setActive(true);

        Category cat = new Category();
        cat.setSlug("chuot");
        cat.setStatus(CatalogStatus.ACTIVE);
        Brand br = new Brand();
        br.setStatus(CatalogStatus.ACTIVE);
        Product p = new Product();
        p.setId(2L);
        p.setName("Chuột Qubix");
        p.setSlug("chuot-qubix");
        p.setCategory(cat);
        p.setBrand(br);
        p.setStatus(CatalogStatus.ACTIVE);
        ProductVariant pv = new ProductVariant();
        pv.setId(20L);
        pv.setProduct(p);
        pv.setSku("MS-20");
        pv.setName("Đen");
        pv.setPrice(550_000L);
        pv.setStock(5);
        pv.setStatus(CatalogStatus.ACTIVE);
        p.setVariants(new ArrayList<>(List.of(pv)));

        User u = new User();
        u.setId(8L);
        AuthUser auth = new AuthUser(8L, "k2@qubix.vn", "Khách 2", Role.CUSTOMER);

        when(variantRepo.lockAllByIdIn(Set.of(20L))).thenReturn(List.of(pv));
        when(userRepo.getReferenceById(8L)).thenReturn(u);
        when(codeGen.next()).thenReturn("QBX-SHIP-001");
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(889L);
            return o;
        });
        when(voucherRepo.findByCodeIgnoreCaseForUpdate("WELCOME100K")).thenReturn(Optional.of(welcome));
        when(usageRepo.countByVoucherIdAndUserIdAndRestoredFalse(51L, 8L)).thenReturn(0L);
        when(orderMapper.toResponse(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            return new OrderResponse(o.getCode(), o.getStatus(), o.getPaymentStatus(), o.getPaymentMethod(),
                    o.getCreatedAt(), o.getPaymentDueAt(), o.getGoodsAmount(), o.getVoucherCode(),
                    o.getDiscountAmount(), o.getShippingFee(), o.getTotalAmount(), o.getCustomerNote(),
                    null, List.of(), o.getCancelReason(), null);
        });

        OrderResponse res = orderService.create(auth, new CreateOrderRequest(
                List.of(new CartItemRequest(20L, 1)),
                new ShippingAddress("Khách 2", "0901234567", "HCM", "Q1", "P1", "12 Le Loi"),
                PaymentMethod.COD,
                null,
                "WELCOME100K"
        ));

        // 550.000 - 100.000 = 450.000 (< ngưỡng freeship 500.000) => cộng lại 30.000đ ship => tổng 480.000đ
        assertEquals(550_000L, res.subtotal());
        assertEquals(100_000L, res.discountAmount());
        assertEquals(30_000L, res.shippingFee());
        assertEquals(480_000L, res.totalAmount());
    }

    @Test
    void adminCannotDeleteUsedVoucherOrCreatePercentOver100() {
        Voucher used = new Voucher();
        used.setId(9L);
        used.setUsedCount(1);
        when(voucherRepo.findById(9L)).thenReturn(Optional.of(used));
        assertEquals("VOUCHER_IN_USE",
                assertThrows(ApiException.class, () -> voucherService.delete(9L)).getCode());

        VoucherRequest badPercent = new VoucherRequest(
                "BAD150", "Sai %", null, DiscountType.PERCENT, 150L, null, 0L, 10, 1, null, null, true);
        assertEquals("VALIDATION_ERROR",
                assertThrows(ApiException.class, () -> voucherService.create(badPercent)).getCode());
    }
}
