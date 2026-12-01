package vn.novatek.repository;

import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.novatek.entity.StockMovement;
import vn.novatek.enums.MovementType;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    @Query("select m from StockMovement m join m.variant v where "
            + "(lower(v.sku) like :q or lower(coalesce(m.orderCode, '')) like :q) "
            + "and (:type is null or m.type = :type) and m.createdAt >= :from and m.createdAt < :to")
    Page<StockMovement> search(@Param("q") String q, @Param("type") MovementType type,
                               @Param("from") Instant from, @Param("to") Instant to, Pageable pageable);

    boolean existsByVariantIdAndTypeNot(Long variantId, MovementType type);

    @Modifying
    @Query("delete from StockMovement m where m.variant.id = :variantId")
    void deleteByVariantId(@Param("variantId") Long variantId);
}
