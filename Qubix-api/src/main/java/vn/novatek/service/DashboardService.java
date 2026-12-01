package vn.novatek.service;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.RefundStatus;
import vn.novatek.enums.Role;
import vn.novatek.repository.*;

/**
 * Số liệu tổng quan (tài liệu yêu cầu 4.7). Doanh thu = tổng tiền hàng (không gồm phí vận chuyển)
 * của đơn COMPLETED, theo thời điểm hoàn thành. Mốc ngày/tuần/tháng tính theo giờ Việt Nam.
 */
@Service
@RequiredArgsConstructor
public class DashboardService {
    static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    private final EntityManager em;
    private final OrderRepository orders;
    private final RefundRepository refunds;
    private final UserRepository users;
    private final ProductVariantRepository variants;
    private final InventoryService inventory;
    private final AppProperties props;
    private final Clock clock;

    @Transactional(readOnly = true)
    public DashboardResponse dashboard(String range) {
        String r = range == null ? "30d" : range.toLowerCase();
        if (!List.of("7d", "30d", "12m").contains(r)) throw ApiException.badRequest("Khoảng thời gian không hợp lệ.");
        LocalDate today = LocalDate.now(clock.withZone(VN));
        Instant startToday = at(today);
        Instant tomorrow = at(today.plusDays(1));
        Instant startWeek = at(today.with(DayOfWeek.MONDAY));
        Instant startMonth = at(today.withDayOfMonth(1));

        boolean monthly = r.equals("12m");
        LocalDate fromDate = switch (r) {
            case "7d" -> today.minusDays(6);
            case "30d" -> today.minusDays(29);
            default -> today.withDayOfMonth(1).minusMonths(11);
        };
        Instant from = at(fromDate);

        Object[] bank = (Object[]) em.createNativeQuery("select count(*), coalesce(sum(payment_due_at < :now), 0) from orders "
                        + "where payment_method in ('BANK_TRANSFER', 'VNPAY') and payment_status = 'UNPAID' "
                        + "and status in ('PENDING_CONFIRMATION','CONFIRMED')")
                .setParameter("now", clock.instant()).getSingleResult();

        Cards cards = new Cards(revenue(startToday, tomorrow), revenue(startWeek, tomorrow), revenue(startMonth, tomorrow),
                orders.countByCreatedAtGreaterThanEqual(startToday),
                orders.countByStatus(OrderStatus.PENDING_CONFIRMATION),
                orders.countByStatusIn(EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.PACKING)),
                num(bank[0]), num(bank[1]),
                refunds.countByStatus(RefundStatus.PENDING),
                users.countByRoleAndCreatedAtGreaterThanEqual(Role.CUSTOMER, startMonth),
                variants.countLow(props.defaultLowStockThreshold()), variants.countOut());

        return new DashboardResponse(cards, series(from, tomorrow, fromDate, today, monthly), statusRatio(from, tomorrow),
                categoryRevenue(from, tomorrow), topProducts(from, tomorrow),
                variants.findAlerts(props.defaultLowStockThreshold(), PageRequest.of(0, 10)).stream()
                        .map(inventory::toItem).toList());
    }

    // ---------- truy vấn ----------
    private long revenue(Instant from, Instant to) {
        return num(em.createNativeQuery("select coalesce(sum(goods_amount - discount_amount), 0) from orders where status = 'COMPLETED' "
                        + "and completed_at >= :f and completed_at < :t")
                .setParameter("f", from).setParameter("t", to).getSingleResult());
    }

    /** Chuỗi doanh thu theo ngày (7d, 30d) hoặc theo tháng (12m); ngày không có đơn vẫn trả 0 để vẽ biểu đồ liên tục. */
    private List<SeriesPoint> series(Instant from, Instant to, LocalDate fromDate, LocalDate today, boolean monthly) {
        String fmt = monthly ? "%Y-%m" : "%Y-%m-%d";
        List<?> rows = em.createNativeQuery("select date_format(convert_tz(completed_at, '+00:00', '+07:00'), '" + fmt + "') k, "
                        + "sum(goods_amount - discount_amount), count(*) from orders where status = 'COMPLETED' "
                        + "and completed_at >= :f and completed_at < :t group by k")
                .setParameter("f", from).setParameter("t", to).getResultList();
        Map<String, long[]> byKey = new LinkedHashMap<>();
        for (Object o : rows) {
            Object[] row = (Object[]) o;
            byKey.put(String.valueOf(row[0]), new long[] {num(row[1]), num(row[2])});
        }
        List<SeriesPoint> out = new ArrayList<>();
        if (monthly) {
            for (LocalDate d = fromDate; !d.isAfter(today); d = d.plusMonths(1)) {
                String k = String.format("%04d-%02d", d.getYear(), d.getMonthValue());
                long[] v = byKey.getOrDefault(k, new long[] {0, 0});
                out.add(new SeriesPoint(k, v[0], v[1]));
            }
        } else {
            for (LocalDate d = fromDate; !d.isAfter(today); d = d.plusDays(1)) {
                long[] v = byKey.getOrDefault(d.toString(), new long[] {0, 0});
                out.add(new SeriesPoint(d.toString(), v[0], v[1]));
            }
        }
        return out;
    }

    private List<StatusCount> statusRatio(Instant from, Instant to) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (OrderStatus s : OrderStatus.values()) m.put(s.name(), 0L);
        List<?> rows = em.createNativeQuery("select status, count(*) from orders where created_at >= :f and created_at < :t group by status")
                .setParameter("f", from).setParameter("t", to).getResultList();
        for (Object o : rows) {
            Object[] row = (Object[]) o;
            m.put(String.valueOf(row[0]), num(row[1]));
        }
        return m.entrySet().stream().map(e -> new StatusCount(e.getKey(), e.getValue())).toList();
    }

    /** Doanh thu theo danh mục cha hiện tại của sản phẩm (danh mục gốc nếu sản phẩm nằm trực tiếp ở gốc). */
    private List<CategoryRevenue> categoryRevenue(Instant from, Instant to) {
        List<?> rows = em.createNativeQuery("select coalesce(pc.id, c.id) cat_id, coalesce(pc.name, c.name) cat_name, sum(oi.line_total) rev "
                        + "from order_items oi join orders o on o.id = oi.order_id and o.status = 'COMPLETED' "
                        + "and o.completed_at >= :f and o.completed_at < :t "
                        + "join products p on p.id = oi.product_id join categories c on c.id = p.category_id "
                        + "left join categories pc on pc.id = c.parent_id group by cat_id, cat_name order by rev desc")
                .setParameter("f", from).setParameter("t", to).getResultList();
        List<CategoryRevenue> out = new ArrayList<>();
        for (Object o : rows) {
            Object[] r = (Object[]) o;
            out.add(new CategoryRevenue(num(r[0]), String.valueOf(r[1]), num(r[2])));
        }
        return out;
    }

    private List<TopProduct> topProducts(Instant from, Instant to) {
        List<?> rows = em.createNativeQuery("select oi.product_id, oi.product_name, sum(oi.quantity) q, sum(oi.line_total) rev "
                        + "from order_items oi join orders o on o.id = oi.order_id and o.status = 'COMPLETED' "
                        + "and o.completed_at >= :f and o.completed_at < :t "
                        + "group by oi.product_id, oi.product_name order by q desc limit 5")
                .setParameter("f", from).setParameter("t", to).getResultList();
        List<TopProduct> out = new ArrayList<>();
        for (Object o : rows) {
            Object[] r = (Object[]) o;
            out.add(new TopProduct(num(r[0]), String.valueOf(r[1]), num(r[2]), num(r[3])));
        }
        return out;
    }

    static Instant at(LocalDate d) {
        return d.atStartOfDay(VN).toInstant();
    }

    static long num(Object o) {
        return o == null ? 0 : ((Number) o).longValue();
    }
}
