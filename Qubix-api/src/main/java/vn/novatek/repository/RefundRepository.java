package vn.novatek.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.Refund;
import vn.novatek.enums.RefundStatus;

public interface RefundRepository extends JpaRepository<Refund, Long> {
    Optional<Refund> findByOrderId(Long orderId);

    long countByStatus(RefundStatus status);

    List<Refund> findByOrderIdIn(Collection<Long> orderIds);
}
