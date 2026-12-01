package vn.novatek.repository.spec;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import vn.novatek.common.Texts;
import vn.novatek.entity.Order;
import vn.novatek.entity.Refund;
import vn.novatek.entity.User;
import vn.novatek.enums.OrderStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.PaymentStatus;
import vn.novatek.enums.RefundStatus;

public final class OrderSpecs {
    private OrderSpecs() {}

    /** group: BANK_AWAITING | REFUND_PENDING | OVERDUE | null. */
    public static Specification<Order> admin(String q, OrderStatus status, PaymentStatus paymentStatus,
                                             PaymentMethod method, Instant from, Instant to,
                                             String group, Instant now) {
        return (r, cq, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (q != null && !q.isBlank()) {
                Join<Order, User> u = r.join("user");
                String like = Texts.likeContains(q);
                ps.add(cb.or(
                        cb.like(cb.lower(r.get("code")), like),
                        cb.like(cb.lower(r.get("recipientName")), like),
                        cb.like(r.get("recipientPhone"), like),
                        cb.like(cb.lower(u.get("email")), like)));
            }
            if (status != null) ps.add(cb.equal(r.get("status"), status));
            if (paymentStatus != null) ps.add(cb.equal(r.get("paymentStatus"), paymentStatus));
            if (method != null) ps.add(cb.equal(r.get("paymentMethod"), method));
            if (from != null) ps.add(cb.greaterThanOrEqualTo(r.<Instant>get("createdAt"), from));
            if (to != null) ps.add(cb.lessThan(r.<Instant>get("createdAt"), to));
            if ("BANK_AWAITING".equals(group) || "OVERDUE".equals(group)) {
                ps.add(cb.equal(r.get("paymentMethod"), PaymentMethod.BANK_TRANSFER));
                ps.add(cb.equal(r.get("paymentStatus"), PaymentStatus.UNPAID));
                ps.add(r.get("status").in(OrderStatus.PENDING_CONFIRMATION, OrderStatus.CONFIRMED));
                if ("OVERDUE".equals(group)) ps.add(cb.lessThan(r.<Instant>get("paymentDueAt"), now));
            } else if ("REFUND_PENDING".equals(group)) {
                Subquery<Long> sq = cq.subquery(Long.class);
                Root<Refund> f = sq.from(Refund.class);
                sq.select(f.<Long>get("id")).where(cb.equal(f.get("orderId"), r.get("id")),
                        cb.equal(f.get("status"), RefundStatus.PENDING));
                ps.add(cb.exists(sq));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
    }
}
