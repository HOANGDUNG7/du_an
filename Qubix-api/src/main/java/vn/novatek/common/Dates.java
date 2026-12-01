package vn.novatek.common;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

public final class Dates {
    public static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    private Dates() {}

    /** 00:00 giờ Việt Nam của ngày d, dưới dạng Instant (UTC). */
    public static Instant startOfDay(LocalDate d) {
        return d == null ? null : d.atStartOfDay(VN).toInstant();
    }

    /** Mốc loại trừ cho bộ lọc "đến ngày d" (bao gồm cả ngày d). */
    public static Instant endExclusive(LocalDate d) {
        return d == null ? null : d.plusDays(1).atStartOfDay(VN).toInstant();
    }
}
