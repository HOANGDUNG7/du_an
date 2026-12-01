package vn.novatek.event;

/** Sự kiện hủy đơn hàng để gửi email HTML thông báo lý do và trạng thái hoàn tiền (nếu có). */
public record OrderCancelledEvent(
        String email,
        String name,
        String code,
        long totalAmount,
        String reason,
        boolean refundPending) {}
