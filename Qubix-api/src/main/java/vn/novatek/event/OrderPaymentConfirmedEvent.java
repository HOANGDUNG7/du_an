package vn.novatek.event;

import vn.novatek.enums.PaymentMethod;

/** Sự kiện xác nhận đã nhận thanh toán (Chuyển khoản hoặc VNPay) để gửi email @Async sau commit. */
public record OrderPaymentConfirmedEvent(
        String email,
        String name,
        String code,
        long totalAmount,
        PaymentMethod method,
        String note) {}
