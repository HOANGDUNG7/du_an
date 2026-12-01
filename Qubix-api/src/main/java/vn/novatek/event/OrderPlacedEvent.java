package vn.novatek.event;

import java.time.Instant;
import java.util.List;
import vn.novatek.enums.PaymentMethod;

/** Dữ liệu đủ để gửi thư xác nhận sau khi giao dịch đặt hàng đã commit (không cần truy cập DB). */
public record OrderPlacedEvent(String email, String name, String code, long total, PaymentMethod method,
                               Instant deadline, List<String> lines) {}
