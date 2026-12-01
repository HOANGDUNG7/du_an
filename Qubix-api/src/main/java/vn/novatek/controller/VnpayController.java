package vn.novatek.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.VnpayService;
import vn.novatek.service.VnpayService.*;

@RestController
@RequestMapping("/api/payments/vnpay")
@RequiredArgsConstructor
public class VnpayController {

    private final VnpayService vnpay;

    @PostMapping("/create/{orderCode}")
    public CreatePaymentResponse create(@AuthenticationPrincipal AuthUser u,
                                        @PathVariable String orderCode,
                                        HttpServletRequest request) {
        return vnpay.createPaymentUrl(u, orderCode, clientIp(request));
    }

    @PostMapping("/simulate/{orderCode}")
    public SimulateResponse simulate(@AuthenticationPrincipal AuthUser u,
                                     @PathVariable String orderCode,
                                     @RequestBody(required = false) SimulateRequest body) {
        String code = body == null ? "00" : body.responseCode();
        String bank = body == null ? "NCB" : body.bankCode();
        return vnpay.buildSimulatedReturnUrl(u, orderCode, code, bank);
    }

    /** IPN callback do cổng thanh toán VNPay gọi trực tiếp (xác thực bằng HMAC-SHA512). */
    @GetMapping("/ipn")
    public IpnResponse ipn(@RequestParam Map<String, String> params) {
        return vnpay.handleIpn(params);
    }

    /** Xác thực kết quả trả về cho trình duyệt khách hàng sau khi rời cổng VNPay. */
    @GetMapping("/return")
    public ReturnResponse returnUrl(@RequestParam Map<String, String> params) {
        return vnpay.handleReturn(params);
    }

    private static String clientIp(HttpServletRequest req) {
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}
