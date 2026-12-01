package vn.novatek.service;

import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Mã đơn DH-YYYYMMDD-xxxx, số thứ tự tăng trong ngày bằng LAST_INSERT_ID (an toàn khi đặt đồng thời). */
@Component
@RequiredArgsConstructor
public class OrderCodeGenerator {
    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final EntityManager em;
    private final Clock clock;

    /** Gọi trong giao dịch đang mở. */
    public String next() {
        LocalDate day = LocalDate.now(clock.withZone(VN));
        em.createNativeQuery("insert ignore into order_counters(day, last_no) values (:d, 0)")
                .setParameter("d", java.sql.Date.valueOf(day)).executeUpdate();
        em.createNativeQuery("update order_counters set last_no = last_insert_id(last_no + 1) where day = :d")
                .setParameter("d", java.sql.Date.valueOf(day)).executeUpdate();
        Number n = (Number) em.createNativeQuery("select last_insert_id()").getSingleResult();
        return "DH-" + day.format(FMT) + "-" + String.format("%04d", n.longValue());
    }
}
