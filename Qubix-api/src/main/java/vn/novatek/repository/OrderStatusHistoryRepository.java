package vn.novatek.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.OrderStatusHistory;

public interface OrderStatusHistoryRepository extends JpaRepository<OrderStatusHistory, Long> {
    List<OrderStatusHistory> findByOrderIdOrderByCreatedAtAscIdAsc(Long orderId);
}
