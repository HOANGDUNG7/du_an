package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.config.VnpayProperties;
import vn.novatek.dto.AdminDto.TransitionRequest;
import vn.novatek.entity.Order;
import vn.novatek.entity.OrderItem;
import vn.novatek.entity.PaymentEvent;
import vn.novatek.entity.Refund;
import vn.novatek.entity.User;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.PaymentStatus;
import vn.novatek.enums.RefundStatus;
import vn.novatek.enums.Role;
import vn.novatek.mapper.OrderMapper;
import vn.novatek.repository.OrderNoteRepository;
import vn.novatek.repository.OrderRepository;
import vn.novatek.repository.OrderStatusHistoryRepository;
import vn.novatek.repository.PaymentEventRepository;
import vn.novatek.repository.ProductVariantRepository;
import vn.novatek.repository.RefundRepository;
import vn.novatek.security.AuthUser;

@ExtendWith(MockitoExtension.class)
class VnpayServiceTest {

    @Mock private OrderRepository orderRepo;
    @Mock private PaymentEventRepository paymentEventRepo;

    private VnpayProperties vnpayProps;
    private AppProperties appProps;
    private VnpayService vnpayService;

    @BeforeEach
    void setUp() {
        vnpayProps = new VnpayProperties(
                "QUBIXDEMO",
                "TEST_SECRET_KEY_HMAC_SHA512_123456",
                "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
                "http://localhost:5173/thanh-toan/vnpay-return",
                true);
        appProps = new AppProperties(
                30_000L, 500_000L, 24, 3, 5, 8, 5, 15, 30,
                "http://localhost:5173", "./uploads",
                new AppProperties.Jwt("a".repeat(40), 120),
                new AppProperties.Mail(false, "no-reply@qubix.vn"),
                new AppProperties.Cors(List.of()),
                new AppProperties.Seed("admin@qubix.vn", "", false),
                new AppProperties.Store("Qubix", "1900 0000", "cskh@qubix.vn", "HCM", "VCB", "0123", "QUBIX"));
        vnpayService = new VnpayService(orderRepo, paymentEventRepo, vnpayProps, appProps);
    }

    private static Map<String, String> parseQuery(String url) {
        String query = url.substring(url.indexOf('?') + 1);
        Map<String, String> map = new LinkedHashMap<>();
        for (String pair : query.split("&")) {
            int idx = pair.indexOf('=');
            if (idx > 0) {
                map.put(
                        URLDecoder.decode(pair.substring(0, idx), StandardCharsets.US_ASCII),
                        URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.US_ASCII));
            }
        }
        return map;
    }

    @Test
    void hmacSha512SignatureRejectsTamperedAmountAndInvalidChecksum() {
        Map<String, String> raw = new LinkedHashMap<>();
        raw.put("vnp_TxnRef", "QBX-100");
        raw.put("vnp_Amount", "150000000");
        raw.put("vnp_ResponseCode", "00");
        String signed = VnpayService.buildSignedQuery(raw, vnpayProps.hashSecret());
        Map<String, String> validParams = parseQuery("http://x?" + signed);

        assertTrue(VnpayService.verifySignature(validParams, vnpayProps.hashSecret()));

        // Kẻ tấn công sửa số tiền trên URL -> chữ ký lập tức không hợp lệ -> IPN trả mã 97
        Map<String, String> tampered = new LinkedHashMap<>(validParams);
        tampered.put("vnp_Amount", "100");
        assertFalse(VnpayService.verifySignature(tampered, vnpayProps.hashSecret()));
        assertEquals("97", vnpayService.handleIpn(tampered).RspCode());
    }

    @Test
    void ipnConfirmsPaymentOnceAndIsStrictlyIdempotentOnDuplicateCallbacks() {
        Order order = new Order();
        order.setId(55L);
        order.setCode("QBX-VNP-55");
        order.setPaymentMethod(PaymentMethod.VNPAY);
        order.setPaymentStatus(PaymentStatus.UNPAID);
        order.setStatus(OrderStatus.PENDING_CONFIRMATION);
        order.setTotalAmount(2_500_000L);

        when(orderRepo.findByCodeForUpdate("QBX-VNP-55")).thenReturn(Optional.of(order));

        Map<String, String> raw = new LinkedHashMap<>();
        raw.put("vnp_TmnCode", vnpayProps.tmnCode());
        raw.put("vnp_TxnRef", "QBX-VNP-55");
        raw.put("vnp_Amount", "250000000"); // 2.500.000 * 100
        raw.put("vnp_ResponseCode", "00");
        raw.put("vnp_TransactionStatus", "00");
        raw.put("vnp_TransactionNo", "14567890");
        raw.put("vnp_BankCode", "NCB");
        Map<String, String> params = parseQuery("http://x?" + VnpayService.buildSignedQuery(raw, vnpayProps.hashSecret()));

        // Callback lần 1 -> xác nhận PAID, ghi 1 PaymentEvent, trả mã 00
        var first = vnpayService.handleIpn(params);
        assertEquals("00", first.RspCode());
        assertEquals(PaymentStatus.PAID, order.getPaymentStatus());
        verify(paymentEventRepo, times(1)).save(any(PaymentEvent.class));

        // Callback lặp lần 2 và lần 3 từ cổng VNPay -> Idempotent trả mã 02, không ghi thêm event
        var second = vnpayService.handleIpn(params);
        var third = vnpayService.handleIpn(params);
        assertEquals("02", second.RspCode());
        assertEquals("02", third.RspCode());
        verify(paymentEventRepo, times(1)).save(any(PaymentEvent.class));
    }

    @Test
    void ipnRejectsWrongAmountAndSimulatedSandboxFlowVerifiesReturnEndToEnd() {
        Order order = new Order();
        order.setId(77L);
        order.setCode("QBX-SIM-77");
        order.setPaymentMethod(PaymentMethod.VNPAY);
        order.setPaymentStatus(PaymentStatus.UNPAID);
        order.setStatus(OrderStatus.PENDING_CONFIRMATION);
        order.setTotalAmount(1_200_000L);

        AuthUser user = new AuthUser(10L, "khach@qubix.vn", "Khách", Role.CUSTOMER);
        when(orderRepo.findByCodeAndUserId("QBX-SIM-77", 10L)).thenReturn(Optional.of(order));
        when(orderRepo.findByCodeForUpdate("QBX-SIM-77")).thenReturn(Optional.of(order));

        // 1. Tạo URL thanh toán ở chế độ SIMULATED
        var created = vnpayService.createPaymentUrl(user, "QBX-SIM-77", "127.0.0.1");
        assertEquals("SIMULATED", created.mode());
        assertTrue(created.paymentUrl().startsWith("http://localhost:5173/thanh-toan/vnpay-sandbox?"));
        assertTrue(VnpayService.verifySignature(parseQuery(created.paymentUrl()), vnpayProps.hashSecret()));

        // 2. Sai số tiền -> trả mã 04 (Invalid Amount)
        Map<String, String> wrongAmtRaw = new LinkedHashMap<>();
        wrongAmtRaw.put("vnp_TxnRef", "QBX-SIM-77");
        wrongAmtRaw.put("vnp_Amount", "99900");
        wrongAmtRaw.put("vnp_ResponseCode", "00");
        var wrongAmt = vnpayService.handleIpn(parseQuery("http://x?" + VnpayService.buildSignedQuery(wrongAmtRaw, vnpayProps.hashSecret())));
        assertEquals("04", wrongAmt.RspCode());
        assertEquals(PaymentStatus.UNPAID, order.getPaymentStatus());

        // 3. Ký phản hồi giả lập thành công trên server -> handleReturn xác thực chữ ký và chuyển PAID
        var sim = vnpayService.buildSimulatedReturnUrl(user, "QBX-SIM-77", "00", "NCB");
        Map<String, String> simParams = parseQuery(sim.returnUrl());
        assertTrue(simParams.get("vnp_TxnRef").startsWith("QBX-SIM-77_"));
        var ret = vnpayService.handleReturn(simParams);
        assertTrue(ret.validSignature());
        assertTrue(ret.success());
        assertEquals("QBX-SIM-77", ret.orderCode());
        assertEquals(PaymentStatus.PAID, order.getPaymentStatus());
    }

    @Test
    void enforcesOwnershipBlocksSimulateWhenDisabledAndHandlesVnpayRefundAndManualConfirmGuard() {
        AuthUser stranger = new AuthUser(99L, "stranger@qubix.vn", "Stranger", Role.CUSTOMER);
        when(orderRepo.findByCodeAndUserId("QBX-OWN-1", 99L)).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ApiException.class,
                () -> vnpayService.createPaymentUrl(stranger, "QBX-OWN-1", "127.0.0.1")).getStatus().value());
        assertEquals(404, assertThrows(ApiException.class,
                () -> vnpayService.buildSimulatedReturnUrl(stranger, "QBX-OWN-1", "00", "NCB")).getStatus().value());

        // Khi cấu hình VNPay Sandbox thật (simulate=false, tmnCode thật) -> /simulate phải trả 403
        VnpayProperties realSandboxProps = new VnpayProperties(
                "REALTMN01", vnpayProps.hashSecret(), vnpayProps.payUrl(), vnpayProps.returnUrl(), false);
        VnpayService realService = new VnpayService(orderRepo, paymentEventRepo, realSandboxProps, appProps);
        assertEquals("SIMULATION_DISABLED", assertThrows(ApiException.class,
                () -> realService.buildSimulatedReturnUrl(stranger, "QBX-OWN-1", "00", "NCB")).getCode());

        // Đơn VNPAY: chặn Admin bấm xác nhận thủ công, và khi hủy đơn đã PAID thì tự tạo Refund(PENDING)
        OrderStatusHistoryRepository historyRepo = mock(OrderStatusHistoryRepository.class);
        RefundRepository refundRepo = mock(RefundRepository.class);
        OrderNoteRepository noteRepo = mock(OrderNoteRepository.class);
        ProductVariantRepository variantRepo = mock(ProductVariantRepository.class);
        OrderMapper orderMapper = mock(OrderMapper.class);

        OrderService orderService = new OrderService(
                orderRepo, historyRepo, paymentEventRepo, refundRepo, noteRepo,
                variantRepo, null, null, null, null,
                new CatalogRules(), null, orderMapper, appProps, null);

        User customer = new User();
        customer.setId(10L);
        customer.setFullName("Khách");
        customer.setEmail("k@qubix.vn");

        Order vnpOrder = new Order();
        vnpOrder.setId(500L);
        vnpOrder.setCode("QBX-VNP-500");
        vnpOrder.setUser(customer);
        vnpOrder.setPaymentMethod(PaymentMethod.VNPAY);
        vnpOrder.setPaymentStatus(PaymentStatus.UNPAID);
        vnpOrder.setStatus(OrderStatus.PENDING_CONFIRMATION);
        vnpOrder.setTotalAmount(3_000_000L);
        OrderItem item = new OrderItem();
        item.setVariantId(1L);
        item.setQuantity(1);
        vnpOrder.addItem(item);

        AuthUser admin = new AuthUser(1L, "admin@qubix.vn", "Admin", Role.ADMIN);
        when(orderRepo.findByIdForUpdate(500L)).thenReturn(Optional.of(vnpOrder));

        // Chặn xác nhận thanh toán thủ công trên đơn VNPAY
        assertEquals("PAYMENT_NOT_CONFIRMABLE", assertThrows(ApiException.class,
                () -> orderService.confirmPayment(500L, "Thử xác nhận tay", admin)).getCode());

        // Sau khi VNPAY đã PAID, Admin hủy đơn -> tự sinh bản ghi Refund(PENDING)
        vnpOrder.setPaymentStatus(PaymentStatus.PAID);
        Refund[] createdRefund = new Refund[1];
        when(variantRepo.lockAllByIdIn(List.of(1L))).thenReturn(List.of());
        when(refundRepo.findByOrderId(500L)).thenAnswer(inv -> Optional.ofNullable(createdRefund[0]));
        when(refundRepo.save(any(Refund.class))).thenAnswer(inv -> {
            createdRefund[0] = inv.getArgument(0);
            return createdRefund[0];
        });
        when(historyRepo.findByOrderIdOrderByCreatedAtAscIdAsc(500L)).thenReturn(List.of());
        when(paymentEventRepo.findByOrderIdOrderByCreatedAtAscIdAsc(500L)).thenReturn(List.of());
        when(noteRepo.findByOrderIdOrderByCreatedAtAscIdAsc(500L)).thenReturn(List.of());

        orderService.transition(500L, new TransitionRequest(
                OrderStatus.CANCELLED, OrderStatus.PENDING_CONFIRMATION, "Khách yêu cầu hủy", null, null, null), admin);

        assertNotNull(createdRefund[0]);
        assertEquals(RefundStatus.PENDING, createdRefund[0].getStatus());
        assertEquals(3_000_000L, createdRefund[0].getAmount());
    }
}
