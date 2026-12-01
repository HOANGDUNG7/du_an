package vn.novatek.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.OrderItem;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {
    boolean existsByProductId(Long productId);

    boolean existsByVariantId(Long variantId);
}
