package vn.novatek.service;

import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.PageResponse;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.OrderStatus;
import vn.novatek.repository.ProductVariantRepository;

import static vn.novatek.service.DashboardService.at;
import static vn.novatek.service.DashboardService.num;

/** Báo cáo chi tiết (tài liệu yêu cầu 3.7). Dùng cùng định nghĩa chỉ số với Dashboard. */
@Service
@RequiredArgsConstructor
public class ReportService {
    private final EntityManager em;
    private final ProductVariantRepository variants;
    private final InventoryService inventory;
    private final AppProperties props;

    /** Doanh thu thực nhận (đã trừ voucher) theo ngày hoặc tháng; lọc danh mục và phương thức thanh toán. */
    @Transactional(readOnly = true)
    public List<SeriesPoint> revenue(LocalDate from, LocalDate to, Long categoryId, String method, String group) {
        range(from, to);
        String fmt = "MONTH".equalsIgnoreCase(group) ? "%Y-%m" : "%Y-%m-%d";
        String methodParam = method == null ? "" : method.toUpperCase();
        List<?> rows;
        if (categoryId == null) {
            rows = em.createNativeQuery("select date_format(convert_tz(o.completed_at, '+00:00', '+07:00'), '" + fmt + "') k, "
                            + "sum(o.goods_amount - o.discount_amount), count(o.id) from orders o "
                            + "where o.status = 'COMPLETED' and o.completed_at >= :f and o.completed_at < :t "
                            + "and (:method = '' or o.payment_method = :method) group by k order by k")
                    .setParameter("f", at(from)).setParameter("t", at(to.plusDays(1)))
                    .setParameter("method", methodParam).getResultList();
        } else {
            rows = em.createNativeQuery("select date_format(convert_tz(o.completed_at, '+00:00', '+07:00'), '" + fmt + "') k, "
                            + "sum(round(oi.line_total * (o.goods_amount - o.discount_amount) / nullif(o.goods_amount, 0))), "
                            + "count(distinct o.id) from orders o join order_items oi on oi.order_id = o.id "
                            + "join products p on p.id = oi.product_id join categories c on c.id = p.category_id "
                            + "where o.status = 'COMPLETED' and o.completed_at >= :f and o.completed_at < :t "
                            + "and (:method = '' or o.payment_method = :method) "
                            + "and (c.id = :cat or c.parent_id = :cat) group by k order by k")
                    .setParameter("f", at(from)).setParameter("t", at(to.plusDays(1)))
                    .setParameter("method", methodParam)
                    .setParameter("cat", categoryId).getResultList();
        }
        List<SeriesPoint> out = new ArrayList<>();
        for (Object o : rows) {
            Object[] r = (Object[]) o;
            out.add(new SeriesPoint(String.valueOf(r[0]), num(r[1]), num(r[2])));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public OrdersReport orders(LocalDate from, LocalDate to, String status, String method) {
        range(from, to);
        String st = status == null ? "" : status.toUpperCase();
        if (!st.isEmpty()) {
            try {
                OrderStatus.valueOf(st);
            } catch (IllegalArgumentException e) {
                throw ApiException.badRequest("Trạng thái không hợp lệ.");
            }
        }
        String m = method == null ? "" : method.toUpperCase();
        Instant f = at(from);
        Instant t = at(to.plusDays(1));
        String where = "where created_at >= :f and created_at < :t and (:st = '' or status = :st) and (:m = '' or payment_method = :m)";
        long total = num(em.createNativeQuery("select count(*) from orders " + where)
                .setParameter("f", f).setParameter("t", t).setParameter("st", st).setParameter("m", m).getSingleResult());
        long cancelled = num(em.createNativeQuery("select count(*) from orders " + where + " and status = 'CANCELLED'")
                .setParameter("f", f).setParameter("t", t).setParameter("st", st).setParameter("m", m).getSingleResult());
        long refunded = num(em.createNativeQuery("select coalesce(sum(r.amount), 0) from refunds r join orders o on o.id = r.order_id "
                        + "where r.status = 'COMPLETED' and r.processed_at >= :f and r.processed_at < :t "
                        + "and (:m = '' or o.payment_method = :m)")
                .setParameter("f", f).setParameter("t", t).setParameter("m", m).getSingleResult());
        return new OrdersReport(total, cancelled, refunded,
                group("select status, count(*) from orders " + where + " group by status", f, t, st, m),
                group("select payment_method, count(*) from orders " + where + " group by payment_method", f, t, st, m));
    }

    /** Xếp hạng sản phẩm theo số lượng bán của đơn COMPLETED; lọc danh mục, thương hiệu. */
    @Transactional(readOnly = true)
    public PageResponse<ProductRankRow> products(LocalDate from, LocalDate to, Long categoryId, Long brandId, int page, int size) {
        range(from, to);
        int sz = Math.min(Math.max(size, 1), 100);
        int pg = Math.max(page, 0);
        String base = "from order_items oi join orders o on o.id = oi.order_id and o.status = 'COMPLETED' "
                + "and o.completed_at >= :f and o.completed_at < :t join products p on p.id = oi.product_id "
                + "join categories c on c.id = p.category_id where (:cat = 0 or c.id = :cat or c.parent_id = :cat) "
                + "and (:brand = 0 or p.brand_id = :brand)";
        Instant f = at(from);
        Instant t = at(to.plusDays(1));
        long cat = categoryId == null ? 0L : categoryId;
        long brand = brandId == null ? 0L : brandId;
        long total = num(em.createNativeQuery("select count(*) from (select oi.sku " + base + " group by oi.sku) x")
                .setParameter("f", f).setParameter("t", t).setParameter("cat", cat).setParameter("brand", brand).getSingleResult());
        List<?> rows = em.createNativeQuery("select oi.sku, oi.product_name, oi.variant_name, sum(oi.quantity) q, sum(oi.line_total) rev "
                        + base + " group by oi.sku, oi.product_name, oi.variant_name order by q desc, rev desc limit :lim offset :off")
                .setParameter("f", f).setParameter("t", t).setParameter("cat", cat).setParameter("brand", brand)
                .setParameter("lim", sz).setParameter("off", pg * sz).getResultList();
        List<ProductRankRow> out = new ArrayList<>();
        int rank = pg * sz;
        for (Object o : rows) {
            Object[] r = (Object[]) o;
            out.add(new ProductRankRow(++rank, String.valueOf(r[0]), String.valueOf(r[1]), String.valueOf(r[2]), num(r[3]), num(r[4])));
        }
        return PageResponse.of(out, total, pg, sz);
    }

    /** Báo cáo tồn kho: không có lọc thời gian; lọc danh mục, thương hiệu, tình trạng (ALL, OK, LOW, OUT). */
    @Transactional(readOnly = true)
    public PageResponse<InventoryItem> inventory(Long categoryId, Long brandId, String state, int page, int size) {
        String st = state == null || state.isBlank() ? "ALL" : state.toUpperCase();
        if (!List.of("ALL", "OK", "LOW", "OUT").contains(st)) throw ApiException.badRequest("Bộ lọc tồn kho không hợp lệ.");
        int sz = Math.min(Math.max(size, 1), 100);
        int pg = Math.max(page, 0);
        String where = "from product_variants v join products p on p.id = v.product_id join categories c on c.id = p.category_id "
                + "where (:cat = 0 or c.id = :cat or c.parent_id = :cat) and (:brand = 0 or p.brand_id = :brand) and "
                + "(:st = 'ALL' or (v.status = 'ACTIVE' and ((:st = 'OUT' and v.stock = 0) or (:st = 'LOW' and v.stock > 0 "
                + "and v.stock <= coalesce(v.low_stock_threshold, :def)) or (:st = 'OK' and v.stock > coalesce(v.low_stock_threshold, :def)))))";
        long cat = categoryId == null ? 0L : categoryId;
        long brand = brandId == null ? 0L : brandId;
        long total = num(em.createNativeQuery("select count(*) " + where).setParameter("cat", cat).setParameter("brand", brand)
                .setParameter("st", st).setParameter("def", props.defaultLowStockThreshold()).getSingleResult());
        List<?> ids = em.createNativeQuery("select v.id " + where + " order by v.stock asc, v.id asc limit :lim offset :off")
                .setParameter("cat", cat).setParameter("brand", brand).setParameter("st", st)
                .setParameter("def", props.defaultLowStockThreshold()).setParameter("lim", sz).setParameter("off", pg * sz)
                .getResultList();
        List<Long> idList = ids.stream().map(DashboardService::num).toList();
        Map<Long, ProductVariant> byId = new LinkedHashMap<>();
        variants.findByIdIn(idList).forEach(v -> byId.put(v.getId(), v));
        List<InventoryItem> items = idList.stream().map(byId::get).map(inventory::toItem).toList();
        return PageResponse.of(items, total, pg, sz);
    }

    private List<StatusCount> group(String sql, Instant f, Instant t, String st, String m) {
        List<?> rows = em.createNativeQuery(sql).setParameter("f", f).setParameter("t", t)
                .setParameter("st", st).setParameter("m", m).getResultList();
        List<StatusCount> out = new ArrayList<>();
        for (Object o : rows) {
            Object[] r = (Object[]) o;
            out.add(new StatusCount(String.valueOf(r[0]), num(r[1])));
        }
        return out;
    }

    private static void range(LocalDate from, LocalDate to) {
        if (from == null || to == null) throw ApiException.badRequest("Vui lòng chọn khoảng thời gian.");
        if (to.isBefore(from)) throw ApiException.invalid("to", "Ngày kết thúc phải sau ngày bắt đầu.");
    }
}
