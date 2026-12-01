package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AccountDto.AddressRequest;
import vn.novatek.dto.AdminDto.StoreSettingsRequest;
import vn.novatek.dto.ConfigDto.PublicConfig;
import vn.novatek.dto.OrderDto.PaymentStatusResponse;
import vn.novatek.dto.OrderDto.ShippingAddress;
import vn.novatek.entity.AppSetting;
import vn.novatek.entity.Order;
import vn.novatek.entity.PaymentEvent;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.PaymentStatus;
import vn.novatek.enums.Role;
import vn.novatek.mapper.OrderMapper;
import vn.novatek.repository.*;
import vn.novatek.security.AuthUser;

@ExtendWith(MockitoExtension.class)
class PaymentPollingAndValidationTest {

    @Mock OrderRepository orders;
    @Mock OrderStatusHistoryRepository history;
    @Mock PaymentEventRepository paymentEvents;
    @Mock RefundRepository refunds;
    @Mock OrderNoteRepository notes;
    @Mock ProductVariantRepository variantRepo;
    @Mock ProductRepository productRepo;
    @Mock UserRepository userRepo;
    @Mock CartItemRepository cartRepo;
    @Mock InventoryService inventory;
    @Mock CatalogRules rules;
    @Mock OrderCodeGenerator codes;
    @Mock OrderMapper mapper;
    @Mock ApplicationEventPublisher events;
    @Mock AppSettingRepository settingRepo;

    private AppProperties props() {
        return new AppProperties(
                30_000, 500_000, 24, 3, 5, 8, 5, 15, 30,
                "http://localhost:5173", "./uploads",
                new AppProperties.Jwt("12345678901234567890123456789012", 120),
                new AppProperties.Mail(false, "no-reply@qubix.vn"),
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Seed("admin@qubix.vn", "", false),
                new AppProperties.Store("Qubix", "1900 0000", "cskh@qubix.vn", "TP.HCM", "MB", "MB Bank", "0987654321", "CONG TY QUBIX"));
    }

    private OrderService orderService() {
        return new OrderService(orders, history, paymentEvents, refunds, notes, variantRepo, productRepo,
                userRepo, cartRepo, inventory, rules, codes, mapper, props(), events);
    }

    @Test
    void paymentStatusMineReturnsLightweightSnapshotForOwnerWithPaidAt() {
        OrderService service = orderService();
        AuthUser owner = new AuthUser(10L, "owner@qubix.vn", "Chủ đơn", Role.CUSTOMER);

        Order order = new Order();
        order.setId(55L);
        order.setCode("DH-20261128-0001");
        order.setStatus(OrderStatus.CONFIRMED);
        order.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        order.setPaymentStatus(PaymentStatus.PAID);
        Instant deadline = Instant.parse("2026-11-29T10:00:00Z");
        order.setPaymentDueAt(deadline);
        order.setTotalAmount(19_500_000L);

        PaymentEvent ev = new PaymentEvent();
        ev.setType("PAID_CONFIRMED");
        Instant paidAt = Instant.parse("2026-11-28T07:15:00Z");
        ev.setCreatedAt(paidAt);

        when(orders.findByCodeAndUserId("DH-20261128-0001", 10L)).thenReturn(Optional.of(order));
        when(paymentEvents.findByOrderIdOrderByCreatedAtAscIdAsc(55L)).thenReturn(List.of(ev));

        PaymentStatusResponse res = service.paymentStatusMine(owner, "DH-20261128-0001");
        assertEquals("DH-20261128-0001", res.orderCode());
        assertEquals(OrderStatus.CONFIRMED, res.status());
        assertEquals(PaymentMethod.BANK_TRANSFER, res.paymentMethod());
        assertEquals(PaymentStatus.PAID, res.paymentStatus());
        assertEquals(paidAt, res.paidAt());
        assertEquals(deadline, res.paymentDeadline());
        assertEquals(19_500_000L, res.totalAmount());
    }

    @Test
    void paymentStatusMineBlocksCrossUserIdorWith404() {
        OrderService service = orderService();
        AuthUser stranger = new AuthUser(99L, "stranger@qubix.vn", "Người lạ", Role.CUSTOMER);

        when(orders.findByCodeAndUserId("DH-20261128-0001", 99L)).thenReturn(Optional.empty());

        ApiException ex = assertThrows(ApiException.class,
                () -> service.paymentStatusMine(stranger, "DH-20261128-0001"));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
    }

    @Test
    void vietnamesePhoneValidationRejectsInvalidPrefixesAndLengths() {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

        // Đầu số 03, 05, 07, 08, 09 đúng 10 chữ số đều hợp lệ
        for (String okPhone : List.of("0381234567", "0561234567", "0701234567", "0881234567", "0912345678")) {
            ShippingAddress addr = new ShippingAddress("Nguyễn Văn A", okPhone, "TP.HCM", "Quận 1", "Phường Bến Nghé", "12 Lê Lợi");
            assertTrue(validator.validate(addr).isEmpty(), "Phải chấp nhận SĐT hợp lệ: " + okPhone);
            AddressRequest req = new AddressRequest("Nguyễn Văn A", okPhone, "TP.HCM", "Quận 1", "Phường Bến Nghé", "12 Lê Lợi", true);
            assertTrue(validator.validate(req).isEmpty(), "AddressRequest phải chấp nhận: " + okPhone);
        }

        // Các chuỗi lỗi như 012345678, thiếu/thừa số, sai đầu số phải bị chặn
        for (String badPhone : List.of("012345678", "0123456789", "0241234567", "091234567", "09123456789", "1912345678")) {
            ShippingAddress addr = new ShippingAddress("Nguyễn Văn A", badPhone, "TP.HCM", "Quận 1", "Phường Bến Nghé", "12 Lê Lợi");
            assertFalse(validator.validate(addr).isEmpty(), "Phải chặn SĐT sai định dạng: " + badPhone);
            AddressRequest req = new AddressRequest("Nguyễn Văn A", badPhone, "TP.HCM", "Quận 1", "Phường Bến Nghé", "12 Lê Lợi", false);
            assertFalse(validator.validate(req).isEmpty(), "AddressRequest phải chặn SĐT sai: " + badPhone);
        }
    }

    @Test
    void settingsServicePersistsBankCodeAndReplacesLegacyPlaceholders() {
        SettingsService service = new SettingsService(settingRepo, props());
        when(settingRepo.findAll()).thenReturn(List.of(
                new AppSetting("bank.name", "Ngân hàng (cập nhật)"),
                new AppSetting("bank.accountNumber", "0000000000")));

        PublicConfig cfg = service.publicConfig();
        assertEquals("MB", cfg.bank().bankCode());
        assertEquals("MB Bank", cfg.bank().bankName());
        assertEquals("0987654321", cfg.bank().accountNumber());

        service.update(new StoreSettingsRequest(
                "Qubix", "1900 0000", "cskh@qubix.vn", "TP.HCM",
                "vcb", "Vietcombank", "1029384756", "CONG TY QUBIX",
                30_000L, 500_000L, 24));
        verify(settingRepo).save(argThat(s -> "bank.code".equals(s.getKey()) && "VCB".equals(s.getValue())));
    }

    @Test
    void springBinderBindsAppPropertiesStoreAndJacksonDeserializesStoreSettingsRequest() throws Exception {
        var env = new org.springframework.mock.env.MockEnvironment()
                .withProperty("app.shipping-fee", "30000")
                .withProperty("app.free-shipping-threshold", "500000")
                .withProperty("app.bank-transfer-deadline-hours", "24")
                .withProperty("app.store.name", "Qubix")
                .withProperty("app.store.hotline", "1900 0000")
                .withProperty("app.store.email", "cskh@qubix.vn")
                .withProperty("app.store.address", "TP.HCM")
                .withProperty("app.store.bank-code", "MB")
                .withProperty("app.store.bank-name", "MB Bank")
                .withProperty("app.store.account-number", "0987654321")
                .withProperty("app.store.account-name", "CONG TY QUBIX");
        AppProperties bound = org.springframework.boot.context.properties.bind.Binder.get(env)
                .bind("app", AppProperties.class).get();
        assertNotNull(bound.store());
        assertEquals("MB", bound.store().bankCode());
        assertEquals("MB Bank", bound.store().bankName());
        assertFalse(bound.isOauthMockEnabled());

        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        StoreSettingsRequest req = mapper.readValue(
                "{\"name\":\"Qubix\",\"bankCode\":\"VCB\",\"bankName\":\"Vietcombank\",\"accountNumber\":\"1029384756\",\"accountName\":\"CONG TY QUBIX\",\"shippingFee\":30000,\"freeShippingThreshold\":500000,\"bankTransferDeadlineHours\":24}",
                StoreSettingsRequest.class);
        assertEquals("VCB", req.bankCode());
        assertEquals("Vietcombank", req.bankName());
    }
}
