package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

import jakarta.servlet.FilterChain;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.context.SecurityContextHolder;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AccountDto.AddressRequest;
import vn.novatek.dto.AdminDto.StoreSettingsRequest;
import vn.novatek.dto.CartDto.CartItemRequest;
import vn.novatek.dto.OrderDto.CreateOrderRequest;
import vn.novatek.dto.OrderDto.OrderItemDto;
import vn.novatek.dto.OrderDto.OrderResponse;
import vn.novatek.dto.OrderDto.ShippingAddress;
import vn.novatek.entity.*;
import vn.novatek.enums.*;
import vn.novatek.job.OverdueOrderJob;
import vn.novatek.mapper.AddressMapper;
import vn.novatek.mapper.InventoryMapper;
import vn.novatek.mapper.OrderMapper;
import vn.novatek.mapper.ProductMapper;
import vn.novatek.mapper.UserMapper;
import vn.novatek.repository.*;
import vn.novatek.security.AuthUser;
import vn.novatek.security.JwtAuthFilter;
import vn.novatek.security.JwtService;
import vn.novatek.security.SecurityErrors;

@ExtendWith(MockitoExtension.class)
class FivePillarsAuditTest {

    @Mock private UserRepository userRepo;
    @Mock private AddressRepository addressRepo;
    @Mock private AddressMapper addressMapper;
    @Mock private UserMapper userMapper;
    @Mock private OrderRepository orderRepo;
    @Mock private OrderStatusHistoryRepository historyRepo;
    @Mock private PaymentEventRepository paymentEventRepo;
    @Mock private RefundRepository refundRepo;
    @Mock private OrderNoteRepository noteRepo;
    @Mock private ProductVariantRepository variantRepo;
    @Mock private ProductRepository productRepo;
    @Mock private CartItemRepository cartRepo;
    @Mock private StockMovementRepository movementRepo;
    @Mock private OrderCodeGenerator codeGen;
    @Mock private OrderMapper orderMapper;
    @Mock private InventoryMapper inventoryMapper;
    @Mock private ApplicationEventPublisher events;
    @Mock private AppSettingRepository settingRepo;
    @Mock private SecurityErrors securityErrors;
    @Mock private CategoryRepository categoryRepo;
    @Mock private BrandRepository brandRepo;
    @Mock private ProductMapper productMapper;
    @Mock private ProductAttributeService attributeService;
    @Mock private HomeProductGroupRepository homeGroupRepo;
    @Mock private HomeProductGroupItemRepository homeGroupItemRepo;
    @Mock private HomeLayoutModuleRepository homeLayoutModuleRepo;
    @Mock private OverdueOrderService overdueOrderService;

    private AppProperties props;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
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

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    // =========================================================================
    // 1. XÁC THỰC, PHÂN QUYỀN, THU HỒI JWT TỨC THÌ, CHỐNG TỰ KHÓA & IDOR
    // =========================================================================

    @Test
    void jwtFilterImmediatelyRejectsOldTokenWhenAccountLockedOrDemoted() throws Exception {
        JwtService jwtService = new JwtService(props);
        JwtAuthFilter filter = new JwtAuthFilter(jwtService, userRepo, securityErrors);

        User target = new User();
        target.setId(5L);
        target.setEmail("staff@qubix.vn");
        target.setFullName("Admin Phụ");
        target.setRole(Role.ADMIN);
        target.setTokenVersion(1);
        target.setLocked(false);

        String oldToken = jwtService.create(target);
        when(userRepo.findById(5L)).thenReturn(Optional.of(target));

        // Trước khi khóa: token hợp lệ -> SecurityContext có ROLE_ADMIN
        MockHttpServletRequest req1 = new MockHttpServletRequest("GET", "/api/admin/orders");
        req1.addHeader("Authorization", "Bearer " + oldToken);
        filter.doFilter(req1, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());

        // Admin khác khóa tài khoản (bump tokenVersion + setLocked(true))
        UserAdminService userAdmin = new UserAdminService(
                userRepo, addressRepo, orderRepo, null, null, userMapper, addressMapper, props);
        User superAdmin = new User();
        superAdmin.setId(1L);
        superAdmin.setRole(Role.ADMIN);
        when(userRepo.lockActiveAdmins()).thenReturn(List.of(superAdmin, target));
        userAdmin.lock(5L, new AuthUser(1L, "admin@qubix.vn", "Super Admin", Role.ADMIN));

        assertTrue(target.isLocked());
        assertEquals(2, target.getTokenVersion());

        // Gửi lại JWT cũ ngay lập tức -> phải bị từ chối (SecurityContext rỗng -> 401)
        SecurityContextHolder.clearContext();
        MockHttpServletRequest req2 = new MockHttpServletRequest("GET", "/api/admin/orders");
        req2.addHeader("Authorization", "Bearer " + oldToken);
        filter.doFilter(req2, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void userAdminBlocksSelfLockSelfDemoteAndLastAdminAndEmailNormalizes() {
        UserAdminService userAdmin = new UserAdminService(
                userRepo, addressRepo, orderRepo, null, null, userMapper, addressMapper, props);

        User onlyAdmin = new User();
        onlyAdmin.setId(1L);
        onlyAdmin.setRole(Role.ADMIN);
        onlyAdmin.setLocked(false);

        User otherAdmin = new User();
        otherAdmin.setId(2L);
        otherAdmin.setRole(Role.ADMIN);
        otherAdmin.setLocked(false);

        AuthUser actor1 = new AuthUser(1L, "admin@qubix.vn", "Admin 1", Role.ADMIN);

        when(userRepo.lockActiveAdmins()).thenReturn(List.of(onlyAdmin));
        when(userRepo.findById(1L)).thenReturn(Optional.of(onlyAdmin));
        assertEquals("CANNOT_LOCK_SELF", assertThrows(ApiException.class, () -> userAdmin.lock(1L, actor1)).getCode());
        assertEquals("CANNOT_DEMOTE_SELF",
                assertThrows(ApiException.class, () -> userAdmin.changeRole(1L, Role.CUSTOMER, actor1)).getCode());

        when(userRepo.findById(2L)).thenReturn(Optional.of(otherAdmin));
        assertEquals("LAST_ADMIN", assertThrows(ApiException.class, () -> userAdmin.lock(2L, actor1)).getCode());
        assertEquals("LAST_ADMIN",
                assertThrows(ApiException.class, () -> userAdmin.changeRole(2L, Role.CUSTOMER, actor1)).getCode());

        assertEquals("user@gmail.com", AuthService.normalizeEmail("  User@Gmail.COM  "));
    }

    @Test
    void idorProtectionBlocksCrossUserOrderAndAddressAccess() {
        OrderService orderService = new OrderService(
                orderRepo, historyRepo, paymentEventRepo, refundRepo, noteRepo,
                variantRepo, productRepo, userRepo, cartRepo, null,
                new CatalogRules(), codeGen, orderMapper, props, events);
        AddressService addressService = new AddressService(addressRepo, userRepo, addressMapper);

        AuthUser userA = new AuthUser(10L, "a@qubix.vn", "User A", Role.CUSTOMER);
        when(orderRepo.findByCodeAndUserId("QBX-USER-B", 10L)).thenReturn(Optional.empty());
        when(orderRepo.findByCodeAndUserIdForUpdate("QBX-USER-B", 10L)).thenReturn(Optional.empty());
        when(addressRepo.findByIdAndUserId(99L, 10L)).thenReturn(Optional.empty());

        assertEquals(404, assertThrows(ApiException.class, () -> orderService.getMine(userA, "QBX-USER-B")).getStatus().value());
        assertEquals(404, assertThrows(ApiException.class, () -> orderService.cancelMine(userA, "QBX-USER-B", "hack")).getStatus().value());
        assertEquals(404, assertThrows(ApiException.class, () -> addressService.delete(10L, 99L)).getStatus().value());
        assertEquals(404, assertThrows(ApiException.class, () -> addressService.setDefault(10L, 99L)).getStatus().value());
        assertEquals(404, assertThrows(ApiException.class, () -> addressService.update(10L, 99L,
                new AddressRequest("A", "0901234567", "HCM", "Q1", "P1", "1 Le Loi", false))).getStatus().value());
    }

    // =========================================================================
    // 2. CMS TRANG CHỦ AN TOÀN KHI ẨN / XÓA DANH MỤC
    // =========================================================================

    @Test
    void homepageGroupAndCategoryCardsHandleHiddenOrDeletedCategoryGracefully() {
        CatalogService catalogService = new CatalogService(categoryRepo, brandRepo, productRepo, productMapper, attributeService);
        when(categoryRepo.findById(404L)).thenReturn(Optional.empty());
        assertTrue(catalogService.categoryProductCards(404L, 8).isEmpty());

        Category hiddenParent = new Category();
        hiddenParent.setId(1L);
        hiddenParent.setStatus(CatalogStatus.HIDDEN);
        Category child = new Category();
        child.setId(2L);
        child.setParent(hiddenParent);
        child.setStatus(CatalogStatus.ACTIVE);
        when(categoryRepo.findById(2L)).thenReturn(Optional.of(child));
        assertTrue(catalogService.categoryProductCards(2L, 8).isEmpty());

        HomeProductGroup hiddenCatGroup = new HomeProductGroup();
        hiddenCatGroup.setId(5L);
        hiddenCatGroup.setTitle("Nhóm danh mục đã ẩn");
        hiddenCatGroup.setSource(HomeProductGroup.Source.MANUAL);
        hiddenCatGroup.setCategory(hiddenParent);
        hiddenCatGroup.setActive(true);
        when(homeGroupRepo.findByActiveTrueOrderByZoneAscSortOrderAscIdAsc()).thenReturn(List.of(hiddenCatGroup));

        HomeProductGroupService groupService = new HomeProductGroupService(
                homeGroupRepo, homeGroupItemRepo, productRepo, categoryRepo, homeLayoutModuleRepo, catalogService);
        assertTrue(groupService.publicGroups().isEmpty());
    }

    // =========================================================================
    // 3. ĐỒNG BỘ PHÍ SHIP ĐỘNG TỪ APP_SETTINGS & CHỐNG DOUBLE-SUBMIT (IDEMPOTENCY)
    // =========================================================================

    @Test
    void orderCreateUsesDynamicSettingsAndIdempotencyKeyPreventsDoubleSubmit() {
        Map<String, AppSetting> store = new HashMap<>();
        when(settingRepo.save(any(AppSetting.class))).thenAnswer(inv -> {
            AppSetting s = inv.getArgument(0);
            store.put(s.getKey(), s);
            return s;
        });
        when(settingRepo.findById(anyString())).thenAnswer(inv -> Optional.ofNullable(store.get(inv.getArgument(0))));
        when(settingRepo.findAll()).thenAnswer(inv -> new ArrayList<>(store.values()));

        SettingsService settingsService = new SettingsService(settingRepo, props);
        // Admin đổi phí ship -> 45.000đ, ngưỡng freeship -> 1.000.000đ, hạn CK -> 12 giờ
        settingsService.update(new StoreSettingsRequest(
                "Qubix", "1900 0000", "cskh@qubix.vn", "HCM", "VCB", "0123", "QUBIX",
                45_000L, 1_000_000L, 12));

        assertEquals(45_000L, settingsService.publicConfig().shippingFee());
        assertEquals(1_000_000L, settingsService.publicConfig().freeShippingThreshold());
        assertEquals(12, settingsService.publicConfig().bankTransferDeadlineHours());

        ProductSyncService sync = new ProductSyncService();
        InventoryService inventory = new InventoryService(movementRepo, variantRepo, sync, inventoryMapper, props);
        OrderService orderService = new OrderService(
                orderRepo, historyRepo, paymentEventRepo, refundRepo, noteRepo,
                variantRepo, productRepo, userRepo, cartRepo, inventory,
                new CatalogRules(), codeGen, orderMapper, props, events);
        orderService.setSettingsService(settingsService);

        Category cat = new Category();
        cat.setSlug("chuot");
        cat.setStatus(CatalogStatus.ACTIVE);
        Brand br = new Brand();
        br.setStatus(CatalogStatus.ACTIVE);
        Product p = new Product();
        p.setId(1L);
        p.setName("Chuột Pro");
        p.setSlug("chuot-pro");
        p.setCategory(cat);
        p.setBrand(br);
        p.setStatus(CatalogStatus.ACTIVE);
        ProductVariant v = new ProductVariant();
        v.setId(10L);
        v.setProduct(p);
        v.setSku("MS-1");
        v.setName("Đen");
        v.setPrice(800_000L);
        v.setStock(5);
        v.setStatus(CatalogStatus.ACTIVE);
        p.setVariants(new ArrayList<>(List.of(v)));

        User customer = new User();
        customer.setId(7L);
        when(variantRepo.lockAllByIdIn(Set.of(10L))).thenReturn(List.of(v));
        when(userRepo.getReferenceById(7L)).thenReturn(customer);
        when(codeGen.next()).thenReturn("QBX-IDEM-001");
        when(orderRepo.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(99L);
            return o;
        });
        when(orderMapper.toResponse(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            return new OrderResponse(o.getCode(), o.getStatus(), o.getPaymentStatus(), o.getPaymentMethod(),
                    o.getCreatedAt(), o.getPaymentDueAt(), o.getGoodsAmount(), o.getShippingFee(),
                    o.getTotalAmount(), o.getCustomerNote(), null, List.of(), null, null);
        });

        AuthUser authUser = new AuthUser(7L, "k@qubix.vn", "Khách", Role.CUSTOMER);
        CreateOrderRequest req = new CreateOrderRequest(
                List.of(new CartItemRequest(10L, 1)),
                new ShippingAddress("Khách", "0901234567", "HCM", "Q1", "P1", "12 Le Loi"),
                PaymentMethod.BANK_TRANSFER,
                null);

        OrderResponse first = orderService.create(authUser, req, "checkout-key-abc");
        OrderResponse duplicate = orderService.create(authUser, req, "checkout-key-abc");

        // 800.000 < ngưỡng mới 1.000.000 -> áp dụng phí ship mới 45.000đ (không bị fix cứng 30.000đ)
        assertEquals(45_000L, first.shippingFee());
        assertEquals(845_000L, first.totalAmount());
        long hoursUntilDue = ChronoUnit.HOURS.between(first.createdAt(), first.paymentDeadline());
        assertEquals(12L, hoursUntilDue);

        // Bấm đúp cùng Idempotency-Key -> trả đúng 1 mã đơn, chỉ lưu 1 đơn và chỉ trừ kho 1 lần (5 -> 4)
        assertEquals(first.code(), duplicate.code());
        assertEquals(4, v.getStock());
        verify(orderRepo, times(1)).save(any(Order.class));
        verify(movementRepo, times(1)).save(any(StockMovement.class));
    }

    // =========================================================================
    // 4. MÚI GIỜ VIỆT NAM (0H-7H SÁNG) & CÔ LẬP LỖI TRONG OVERDUE JOB
    // =========================================================================

    @Test
    void vietnamStartOfDayHandlesEarlyMorningUtcAndOverdueJobIsolatesErrors() {
        // 02:30 sáng ngày 26/11 giờ VN = 19:30 ngày 25/11 UTC -> phải nằm TRONG ngày 26/11 VN
        Instant vnStart = DashboardService.at(LocalDate.of(2026, 11, 26));
        Instant vnEnd = DashboardService.at(LocalDate.of(2026, 11, 27));
        Instant orderAt230amVn = Instant.parse("2026-11-25T19:30:00Z");
        assertEquals(Instant.parse("2026-11-25T17:00:00Z"), vnStart);
        assertFalse(orderAt230amVn.isBefore(vnStart));
        assertTrue(orderAt230amVn.isBefore(vnEnd));

        // 3 đơn quá hạn: đơn 1 ném ngoại lệ bất ngờ, đơn 2 và 3 vẫn phải được hủy độc lập
        when(orderRepo.findOverdueBankOrderIds(anyCollection(), any(Instant.class))).thenReturn(List.of(101L, 102L, 103L));
        when(overdueOrderService.cancelIfStillOverdue(101L)).thenThrow(new RuntimeException("DB lock timeout"));
        when(overdueOrderService.cancelIfStillOverdue(102L)).thenReturn(true);
        when(overdueOrderService.cancelIfStillOverdue(103L)).thenReturn(true);

        OverdueOrderJob job = new OverdueOrderJob(orderRepo, overdueOrderService);
        assertDoesNotThrow(job::run);
        verify(overdueOrderService).cancelIfStillOverdue(101L);
        verify(overdueOrderService).cancelIfStillOverdue(102L);
        verify(overdueOrderService).cancelIfStillOverdue(103L);
    }

    // =========================================================================
    // 5. BẢO MẬT UPLOAD ẢNH (CHẶN SVG XSS, GIẢ ĐUÔI & PATH TRAVERSAL)
    // =========================================================================

    @Test
    void fileStorageBlocksSvgXssDisguisedFilesAndPathTraversal(@TempDir Path tempDir) throws Exception {
        AppProperties tempProps = new AppProperties(
                30_000L, 500_000L, 24, 3, 5, 8, 5, 15, 30,
                "http://localhost:5173", tempDir.toString(),
                props.jwt(), props.mail(), props.cors(), props.seed(), props.store());
        FileStorageService storage = new FileStorageService(tempProps);

        MockMultipartFile svgAsJpg = new MockMultipartFile(
                "file", "banner.jpg", "image/jpeg",
                "<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>".getBytes(StandardCharsets.UTF_8));
        ApiException svgEx = assertThrows(ApiException.class, () -> storage.saveImage(svgAsJpg));
        assertEquals(415, svgEx.getStatus().value());

        MockMultipartFile exeAsPng = new MockMultipartFile(
                "file", "malware.png", "image/png",
                "MZ\u0090\u0000FAKE_EXE_PAYLOAD".getBytes(StandardCharsets.UTF_8));
        assertEquals(415, assertThrows(ApiException.class, () -> storage.saveImage(exeAsPng)).getStatus().value());

        byte[] validPng = new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};
        MockMultipartFile traversalPng = new MockMultipartFile("file", "../../evil.png", "image/png", validPng);
        String savedUrl = storage.saveImage(traversalPng);
        assertTrue(savedUrl.startsWith("/uploads/"));
        assertFalse(savedUrl.contains(".."));
        assertTrue(savedUrl.endsWith(".png"));

        Path outsideFile = tempDir.getParent().resolve("outside-secret-test.txt");
        Files.writeString(outsideFile, "keep");
        try {
            storage.delete("/uploads/../outside-secret-test.txt");
            assertTrue(Files.exists(outsideFile));
        } finally {
            Files.deleteIfExists(outsideFile);
        }
    }
}
