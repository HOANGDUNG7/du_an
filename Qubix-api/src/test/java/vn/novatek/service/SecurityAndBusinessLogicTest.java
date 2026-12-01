package vn.novatek.service;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AccountDto.ChangePasswordRequest;
import vn.novatek.dto.AuthDto.AuthResponse;
import vn.novatek.dto.AuthDto.OAuthLoginRequest;
import vn.novatek.dto.AuthDto.RegisterRequest;
import vn.novatek.dto.AuthDto.UserDto;
import vn.novatek.dto.CartDto.CartItemRequest;
import vn.novatek.dto.OrderDto.CreateOrderRequest;
import vn.novatek.dto.OrderDto.ShippingAddress;
import vn.novatek.dto.ReviewDto.CreateReviewRequest;
import vn.novatek.entity.*;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.Role;
import vn.novatek.mapper.UserMapper;
import vn.novatek.repository.*;
import vn.novatek.security.AuthUser;
import vn.novatek.security.JwtService;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SecurityAndBusinessLogicTest {

    @Mock private UserRepository users;
    @Mock private PasswordResetTokenRepository resetTokens;
    @Mock private MailService mail;
    @Mock private UserMapper userMapper;
    @Mock private ProductReviewRepository reviewRepo;
    @Mock private ProductRepository productRepo;
    @Mock private OrderRepository orderRepo;
    @Mock private OrderItemRepository orderItemRepo;

    private static AppProperties props() {
        return propsWithOauthMock(false);
    }

    private static AppProperties propsWithOauthMock(boolean oauthMockEnabled) {
        return new AppProperties(30000, 500000, 24, 3, 5, 8, 5, 15, 30, "http://localhost", "./uploads",
                new AppProperties.Jwt("a".repeat(40), 120), new AppProperties.Mail(false, "a@b.c"),
                new AppProperties.Cors(List.of()), new AppProperties.Seed("a@b.c", "", false),
                new AppProperties.Store("n", "h", "e", "a", "b", "c", "d"),
                new AppProperties.OAuth(oauthMockEnabled));
    }

    @Test
    void oauthRejectsWith403WhenMockDisabled() {
        PasswordEncoder encoder = new BCryptPasswordEncoder(4);
        JwtService jwt = new JwtService(props());
        AuthService authService = new AuthService(users, resetTokens, encoder, jwt, mail, userMapper, props());

        ApiException ex = assertThrows(ApiException.class, () ->
                authService.oauthLogin(new OAuthLoginRequest("GOOGLE", "user@gmail.com", "Khach", "sub-1"))
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertEquals("OAUTH_DISABLED", ex.getCode());
        assertEquals("Đăng nhập mạng xã hội hiện chưa được kích hoạt.", ex.getMessage());
        verifyNoInteractions(users);
    }

    @Test
    void oauthRejectsAdminAccountTakeoverAndUnlinkedPasswordAccount() {
        PasswordEncoder encoder = new BCryptPasswordEncoder(4);
        AppProperties enabledProps = propsWithOauthMock(true);
        JwtService jwt = new JwtService(enabledProps);
        AuthService authService = new AuthService(users, resetTokens, encoder, jwt, mail, userMapper, enabledProps);

        User admin = new User();
        admin.setId(1L);
        admin.setEmail("admin@novatek.vn");
        admin.setRole(Role.ADMIN);
        when(users.findByEmail("admin@novatek.vn")).thenReturn(Optional.of(admin));

        ApiException adminEx = assertThrows(ApiException.class, () ->
                authService.oauthLogin(new OAuthLoginRequest("GOOGLE", "admin@novatek.vn", "Hacker", "sub-1"))
        );
        assertEquals("OAUTH_ADMIN_FORBIDDEN", adminEx.getCode());

        User pwCustomer = new User();
        pwCustomer.setId(2L);
        pwCustomer.setEmail("khach@novatek.vn");
        pwCustomer.setRole(Role.CUSTOMER);
        pwCustomer.setOauthProvider(null);
        when(users.findByEmail("khach@novatek.vn")).thenReturn(Optional.of(pwCustomer));

        ApiException pwEx = assertThrows(ApiException.class, () ->
                authService.oauthLogin(new OAuthLoginRequest("GOOGLE", "khach@novatek.vn", "Hacker", "sub-2"))
        );
        assertEquals("OAUTH_EMAIL_EXISTS", pwEx.getCode());
    }

    @Test
    void registerRequestValidatesVietnamesePhoneFormat() {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

        for (String okPhone : List.of("", "0381234567", "0561234567", "0701234567", "0881234567", "0912345678")) {
            RegisterRequest req = new RegisterRequest("Nguyễn Văn A", "a@qubix.vn", okPhone, "MatKhau123");
            assertTrue(validator.validate(req).isEmpty(), "Phải chấp nhận SĐT hợp lệ khi đăng ký: " + okPhone);
        }
        RegisterRequest nullPhoneReq = new RegisterRequest("Nguyễn Văn A", "a@qubix.vn", null, "MatKhau123");
        assertTrue(validator.validate(nullPhoneReq).isEmpty(), "Phải cho phép bỏ trống SĐT (null)");

        for (String badPhone : List.of("+84912345678", "0123456789", "0241234567", "091234567", "09123456789", "0912 345 678")) {
            RegisterRequest req = new RegisterRequest("Nguyễn Văn A", "a@qubix.vn", badPhone, "MatKhau123");
            assertFalse(validator.validate(req).isEmpty(), "Phải chặn SĐT sai chuẩn VN khi đăng ký: " + badPhone);
        }
    }

    @Test
    void changePasswordBumpsTokenVersionAndReturnsRotatedTokens() {
        PasswordEncoder encoder = new BCryptPasswordEncoder(4);
        JwtService jwt = new JwtService(props());
        AccountService accountService = new AccountService(users, encoder, jwt, userMapper, props());

        User u = new User();
        u.setId(9L);
        u.setEmail("user@novatek.vn");
        u.setFullName("Minh");
        u.setRole(Role.CUSTOMER);
        u.setTokenVersion(2);
        u.setPasswordHash(encoder.encode("OldPass123"));
        u.setMustChangePassword(true);

        when(users.findById(9L)).thenReturn(Optional.of(u));
        when(userMapper.toDto(u)).thenReturn(new UserDto(9L, "Minh", "user@novatek.vn", null, Role.CUSTOMER, false));

        AuthResponse res = accountService.changePassword(9L, new ChangePasswordRequest("OldPass123", "NewPass456"));

        assertEquals(3, u.getTokenVersion());
        assertFalse(u.isMustChangePassword());
        assertNotNull(res.token());
        assertNotNull(res.refreshToken());
        assertEquals(3, jwt.parse(res.token()).get("tv", Integer.class));
    }

    @Test
    void catalogRulesRejectsHiddenBrand() {
        CatalogRules rules = new CatalogRules();
        Brand brand = new Brand();
        brand.setStatus(CatalogStatus.HIDDEN);
        Category category = new Category();
        category.setStatus(CatalogStatus.ACTIVE);
        Product product = new Product();
        product.setStatus(CatalogStatus.ACTIVE);
        product.setBrand(brand);
        product.setCategory(category);
        ProductVariant variant = new ProductVariant();
        variant.setStatus(CatalogStatus.ACTIVE);
        variant.setProduct(product);

        assertFalse(rules.sellable(variant));

        brand.setStatus(CatalogStatus.ACTIVE);
        assertTrue(rules.sellable(variant));
    }

    @Test
    void productSyncOnlySetsMinListPriceWhenPromoStrictlyLessThanPrice() {
        ProductSyncService sync = new ProductSyncService();
        Product p = new Product();
        ProductVariant v = new ProductVariant();
        v.setId(1L);
        v.setStatus(CatalogStatus.ACTIVE);
        v.setPrice(1_000_000L);
        v.setPromoPrice(1_000_000L); // equal, not discounted
        v.setStock(5);
        p.setVariants(List.of(v));

        sync.refresh(p);
        assertNull(p.getMinListPrice());

        v.setPromoPrice(850_000L);
        sync.refresh(p);
        assertEquals(1_000_000L, p.getMinListPrice());
    }

    @Test
    void reviewRejectsExternalImageUrls() {
        ReviewService reviewService = new ReviewService(reviewRepo, productRepo, orderRepo, orderItemRepo);
        AuthUser authUser = new AuthUser(1L, "u@novatek.vn", "Minh", Role.CUSTOMER);
        User user = new User();
        user.setId(1L);
        Order order = new Order();
        order.setId(10L);
        order.setCode("DH-01");
        order.setUser(user);
        order.setStatus(OrderStatus.COMPLETED);
        OrderItem item = new OrderItem();
        item.setId(100L);
        item.setOrder(order);
        item.setProductId(5L);

        when(orderItemRepo.findById(100L)).thenReturn(Optional.of(item));
        when(reviewRepo.existsByOrderItemId(100L)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () ->
                reviewService.create(authUser, new CreateReviewRequest(100L, 5, "Good", List.of("https://evil.example/pixel.png")))
        );
        assertEquals("VALIDATION_ERROR", ex.getCode());
    }

    @Test
    void orderCreateRejectsQuantityOverflow() {
        OrderService orderService = new OrderService(
                null, null, null, null, null, null, null, null, null, null, null, null, null, props(), null);
        AuthUser authUser = new AuthUser(1L, "u@novatek.vn", "Minh", Role.CUSTOMER);
        ShippingAddress addr = new ShippingAddress("Minh", "0901234567", "HCM", "Q1", "123 Le Loi");
        CreateOrderRequest req = new CreateOrderRequest(
                List.of(new CartItemRequest(1L, 600), new CartItemRequest(1L, 500)),
                addr,
                PaymentMethod.COD,
                null
        );

        ApiException ex = assertThrows(ApiException.class, () -> orderService.create(authUser, req));
        assertEquals("VALIDATION_ERROR", ex.getCode());
    }
}
