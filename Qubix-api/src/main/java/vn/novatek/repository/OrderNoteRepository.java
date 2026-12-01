package vn.novatek.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.OrderNote;

public interface OrderNoteRepository extends JpaRepository<OrderNote, Long> {
    List<OrderNote> findByOrderIdOrderByCreatedAtAscIdAsc(Long orderId);
}
