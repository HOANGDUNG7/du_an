package vn.novatek.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.novatek.entity.CartItem;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {
    List<CartItem> findByUserIdOrderByIdAsc(Long userId);

    Optional<CartItem> findByUserIdAndVariantId(Long userId, Long variantId);

    @Modifying
    @Query("delete from CartItem c where c.userId = :userId and c.variant.id in :variantIds")
    void deleteByUserAndVariants(@Param("userId") Long userId, @Param("variantIds") Collection<Long> variantIds);

    @Modifying
    @Query("delete from CartItem c where c.variant.id in :ids")
    void deleteByVariantIds(@Param("ids") Collection<Long> ids);
}
