package vn.novatek.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TreeMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.config.VnpayProperties;
import vn.novatek.entity.Order;
import vn.novatek.entity.PaymentEvent;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.PaymentStatus;
import vn.novatek.event.OrderPaymentConfirmedEvent;
import vn.novatek.repository.OrderRepository;
import vn.novatek.repository.PaymentEventRepository;
import vn.novatek.security.AuthUser;

/**
 * Tích hợp cổng thanh toán VNPay 2.1.0 (HMAC-SHA512 + IPN Idempotency).
 * Hỗ trợ chạy cả VNPay Sandbox thật lẫn chế độ giả lập nội bộ khi không có mạng/Sandbox bảo trì.
 */
@Service
@RequiredArgsConstructor
public class VnpayService {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter VNP_TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final EnumSet<OrderStatus> PAYABLE_STATUSES =
            EnumSet.of(OrderStatus.PENDING_CONFIRMATION, OrderStatus.CONFIRMED);

    private final OrderRepository orders;
    private final PaymentEventRepository paymentEvents;
    private final VnpayProperties vnpay;
    private final AppProperties appProps;
    @Autowired(required = false)
    private ApplicationEventPublisher events;

    public record CreatePaymentResponse(String paymentUrl, String mode, String orderCode, long amount) {}

    public record IpnResponse(String RspCode, String Message) {}

    public record ReturnResponse(
            boolean validSignature,
            boolean success,
            String orderCode,
            long amount,
            String transactionNo,
            String bankCode,
            String responseCode,
            String message) {}

    public record SimulateRequest(String responseCode, String bankCode) {}

    public record SimulateResponse(String returnUrl) {}

    @Transactional(readOnly = true)
    public CreatePaymentResponse createPaymentUrl(AuthUser user, String orderCode, String clientIp) {
        Order o = orders.findByCodeAndUserId(orderCode, user.id()).orElseThrow(ApiException::notFound);
        validatePayable(o);

        ZonedDateTime nowVn = ZonedDateTime.now(VN);
        Map<String, String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", vnpay.tmnCode());
        params.put("vnp_Amount", String.valueOf(Math.multiplyExact(o.getTotalAmount(), 100L)));
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", buildTxnRef(o.getCode()));
        params.put("vnp_OrderInfo", "Thanh toan don hang " + o.getCode());
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", effectiveReturnUrl());
        params.put("vnp_IpAddr", (clientIp == null || clientIp.isBlank()) ? "127.0.0.1" : clientIp);
        params.put("vnp_CreateDate", VNP_TIME.format(nowVn));
        params.put("vnp_ExpireDate", VNP_TIME.format(nowVn.plus(15, ChronoUnit.MINUTES)));

        String signedQuery = buildSignedQuery(params, vnpay.hashSecret());
        String baseUrl = vnpay.isSimulationMode()
                ? stripTrailingSlash(appProps.frontendUrl()) + "/thanh-toan/vnpay-sandbox"
                : vnpay.payUrl();
        return new CreatePaymentResponse(
                baseUrl + "?" + signedQuery,
                vnpay.isSimulationMode() ? "SIMULATED" : "SANDBOX",
                o.getCode(),
                o.getTotalAmount());
    }

    /** Ký phản hồi giả lập phía máy chủ (không bao giờ lộ hashSecret ra trình duyệt). */
    @Transactional(readOnly = true)
    public SimulateResponse buildSimulatedReturnUrl(AuthUser user, String orderCode, String responseCode, String bankCode) {
        if (!vnpay.isSimulationMode()) {
            throw ApiException.forbidden("SIMULATION_DISABLED", "Chế độ giả lập VNPay đang tắt.");
        }
        Order o = orders.findByCodeAndUserId(orderCode, user.id()).orElseThrow(ApiException::notFound);
        String code = (responseCode == null || responseCode.isBlank()) ? "00" : responseCode.trim();
        String bank = (bankCode == null || bankCode.isBlank()) ? "NCB" : bankCode.trim().toUpperCase();

        Map<String, String> params = new TreeMap<>();
        params.put("vnp_TmnCode", vnpay.tmnCode());
        params.put("vnp_Amount", String.valueOf(Math.multiplyExact(o.getTotalAmount(), 100L)));
        params.put("vnp_BankCode", bank);
        params.put("vnp_OrderInfo", "Thanh toan don hang " + o.getCode());
        params.put("vnp_PayDate", VNP_TIME.format(ZonedDateTime.now(VN)));
        params.put("vnp_ResponseCode", code);
        params.put("vnp_TransactionNo", "SIM" + (System.currentTimeMillis() % 1_000_000_000L));
        params.put("vnp_TransactionStatus", code);
        params.put("vnp_TxnRef", buildTxnRef(o.getCode()));

        String signedQuery = buildSignedQuery(params, vnpay.hashSecret());
        return new SimulateResponse(effectiveReturnUrl() + "?" + signedQuery);
    }

    /**
     * Endpoint IPN chuẩn VNPay (Idempotent + khóa dòng PESSIMISTIC_WRITE):
     * - 97: Sai chữ ký HMAC-SHA512
     * - 01: Không tìm thấy đơn
     * - 04: Sai số tiền
     * - 02: Đơn đã được xác nhận trước đó (Idempotency)
     * - 00: Ghi nhận thành công
     */
    @Transactional
    public IpnResponse handleIpn(Map<String, String> rawParams) {
        if (!verifySignature(rawParams, vnpay.hashSecret())) {
            return new IpnResponse("97", "Invalid Checksum");
        }
        String orderCode = extractOrderCode(rawParams.get("vnp_TxnRef"));
        if (orderCode == null || orderCode.isBlank()) {
            return new IpnResponse("01", "Order not Found");
        }
        Order o = orders.findByCodeForUpdate(orderCode).orElse(null);
        if (o == null) {
            return new IpnResponse("01", "Order not Found");
        }
        if (o.getPaymentMethod() != PaymentMethod.VNPAY) {
            return new IpnResponse("02", "Order already confirmed");
        }

        long vnpAmount;
        try {
            vnpAmount = Long.parseLong(rawParams.getOrDefault("vnp_Amount", "-1"));
        } catch (NumberFormatException ex) {
            return new IpnResponse("04", "Invalid Amount");
        }
        if (vnpAmount != Math.multiplyExact(o.getTotalAmount(), 100L)) {
            return new IpnResponse("04", "Invalid Amount");
        }

        // Idempotency: đơn đã PAID hoặc đã CANCELLED thì không cập nhật lại
        if (o.getPaymentStatus() == PaymentStatus.PAID || o.getStatus() == OrderStatus.CANCELLED) {
            return new IpnResponse("02", "Order already confirmed");
        }

        String responseCode = rawParams.getOrDefault("vnp_ResponseCode", "");
        String txStatus = rawParams.getOrDefault("vnp_TransactionStatus", responseCode);
        String txNo = rawParams.getOrDefault("vnp_TransactionNo", "");
        String bankCode = rawParams.getOrDefault("vnp_BankCode", "");

        if ("00".equals(responseCode) && ("00".equals(txStatus) || txStatus.isBlank())) {
            o.setPaymentStatus(PaymentStatus.PAID);
            String note = "VNPay xác nhận thành công" + (txNo.isBlank() ? "" : " · Mã GD: " + txNo)
                    + (bankCode.isBlank() ? "" : " (" + bankCode + ")");
            saveEvent(o.getId(), "VNPAY_PAID", note);
            if (events != null && o.getUser() != null) {
                events.publishEvent(new OrderPaymentConfirmedEvent(
                        o.getUser().getEmail(), o.getUser().getFullName(),
                        o.getCode(), o.getTotalAmount(), PaymentMethod.VNPAY, note));
            }
            return new IpnResponse("00", "Confirm Success");
        }

        saveEvent(o.getId(), "VNPAY_FAILED",
                "Giao dịch VNPay không thành công (mã " + responseCode + ")"
                        + (txNo.isBlank() ? "" : " · Mã GD: " + txNo));
        return new IpnResponse("00", "Confirm Success");
    }

    /**
     * Xác thực trang Return phía khách hàng. Chạy cùng logic idempotent với IPN để localhost dev
     * vẫn cập nhật PAID ngay khi khách quay về, trong khi nếu IPN đã chạy trước thì không bị ghi trùng.
     */
    @Transactional
    public ReturnResponse handleReturn(Map<String, String> rawParams) {
        if (!verifySignature(rawParams, vnpay.hashSecret())) {
            return new ReturnResponse(false, false, extractOrderCode(rawParams.get("vnp_TxnRef")), 0L,
                    rawParams.get("vnp_TransactionNo"), rawParams.get("vnp_BankCode"),
                    "97", "Chữ ký xác thực VNPay không hợp lệ.");
        }
        IpnResponse ipn = handleIpn(rawParams);
        String orderCode = extractOrderCode(rawParams.get("vnp_TxnRef"));
        String responseCode = rawParams.getOrDefault("vnp_ResponseCode", "");
        String txStatus = rawParams.getOrDefault("vnp_TransactionStatus", responseCode);
        long amount = 0L;
        try {
            amount = Long.parseLong(rawParams.getOrDefault("vnp_Amount", "0")) / 100L;
        } catch (NumberFormatException ignored) { }

        boolean paidOk = "00".equals(responseCode)
                && ("00".equals(txStatus) || txStatus.isBlank())
                && ("00".equals(ipn.RspCode()) || "02".equals(ipn.RspCode()));

        String msg = paidOk
                ? "Thanh toán VNPay thành công. Đơn hàng của bạn đã được xác nhận thanh toán."
                : "24".equals(responseCode)
                ? "Bạn đã hủy giao dịch trên cổng thanh toán VNPay."
                : "Giao dịch VNPay không thành công (mã phản hồi: " + responseCode + ").";

        return new ReturnResponse(true, paidOk, orderCode, amount,
                rawParams.get("vnp_TransactionNo"), rawParams.get("vnp_BankCode"),
                responseCode, msg);
    }

    // =========================================================================
    // Cryptographic helpers (Chuẩn VNPay 2.1.0)
    // =========================================================================

    public static String buildSignedQuery(Map<String, String> params, String hashSecret) {
        TreeMap<String, String> sorted = new TreeMap<>();
        params.forEach((k, v) -> {
            if (k != null && v != null && !v.isBlank()
                    && !"vnp_SecureHash".equals(k) && !"vnp_SecureHashType".equals(k)) {
                sorted.put(k, v);
            }
        });
        StringBuilder hashData = new StringBuilder();
        StringBuilder query = new StringBuilder();
        boolean first = true;
        for (Map.Entry<String, String> e : sorted.entrySet()) {
            if (!first) {
                hashData.append('&');
                query.append('&');
            }
            first = false;
            String encodedKey = URLEncoder.encode(e.getKey(), StandardCharsets.US_ASCII);
            String encodedVal = URLEncoder.encode(e.getValue(), StandardCharsets.US_ASCII);
            hashData.append(e.getKey()).append('=').append(encodedVal);
            query.append(encodedKey).append('=').append(encodedVal);
        }
        String secureHash = hmacSha512(hashSecret, hashData.toString());
        return query + "&vnp_SecureHash=" + secureHash;
    }

    public static boolean verifySignature(Map<String, String> params, String hashSecret) {
        if (params == null || hashSecret == null || hashSecret.isBlank()) return false;
        String receivedHash = params.get("vnp_SecureHash");
        if (receivedHash == null || receivedHash.isBlank()) return false;

        TreeMap<String, String> sorted = new TreeMap<>();
        params.forEach((k, v) -> {
            if (k != null && k.startsWith("vnp_") && v != null && !v.isBlank()
                    && !"vnp_SecureHash".equals(k) && !"vnp_SecureHashType".equals(k)) {
                sorted.put(k, v);
            }
        });
        if (sorted.isEmpty()) return false;

        StringBuilder hashData = new StringBuilder();
        boolean first = true;
        for (Map.Entry<String, String> e : sorted.entrySet()) {
            if (!first) hashData.append('&');
            first = false;
            hashData.append(e.getKey()).append('=').append(URLEncoder.encode(e.getValue(), StandardCharsets.US_ASCII));
        }
        String expected = hmacSha512(hashSecret, hashData.toString());
        return MessageDigest.isEqual(
                expected.toLowerCase().getBytes(StandardCharsets.UTF_8),
                receivedHash.trim().toLowerCase().getBytes(StandardCharsets.UTF_8));
    }

    public static String hmacSha512(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(raw);
        } catch (Exception e) {
            throw new IllegalStateException("Không thể ký HMAC-SHA512 cho VNPay.", e);
        }
    }

    public static String buildTxnRef(String orderCode) {
        return orderCode + "_" + System.currentTimeMillis();
    }

    public static String extractOrderCode(String txnRef) {
        if (txnRef == null || txnRef.isBlank()) return null;
        int sep = txnRef.indexOf('_');
        return sep > 0 ? txnRef.substring(0, sep) : txnRef;
    }

    private void validatePayable(Order o) {
        if (o.getPaymentMethod() != PaymentMethod.VNPAY) {
            throw ApiException.conflict("INVALID_PAYMENT_METHOD", "Đơn hàng này không dùng phương thức VNPay.");
        }
        if (o.getPaymentStatus() == PaymentStatus.PAID) {
            throw ApiException.conflict("ALREADY_PAID", "Đơn hàng này đã được thanh toán.");
        }
        if (!PAYABLE_STATUSES.contains(o.getStatus())) {
            throw ApiException.conflict("ORDER_NOT_PAYABLE", "Đơn hàng hiện không thể thanh toán trực tuyến.");
        }
    }

    private void saveEvent(Long orderId, String type, String note) {
        PaymentEvent ev = new PaymentEvent();
        ev.setOrderId(orderId);
        ev.setType(type);
        ev.setNote(note);
        ev.setActorName("VNPay Gateway");
        paymentEvents.save(ev);
    }

    private String effectiveReturnUrl() {
        if (vnpay.returnUrl() != null && !vnpay.returnUrl().isBlank()) return vnpay.returnUrl().trim();
        return stripTrailingSlash(appProps.frontendUrl()) + "/thanh-toan/vnpay-return";
    }

    private static String stripTrailingSlash(String url) {
        if (url == null) return "";
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
