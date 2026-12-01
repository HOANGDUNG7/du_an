package vn.novatek.repository;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.novatek.entity.ProductVariant;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {

    Optional<ProductVariant> findBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

    /** Khóa theo thứ tự id để hai giao dịch cùng đặt nhiều phiên bản không bị deadlock. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from ProductVariant v where v.id in :ids order by v.id")
    List<ProductVariant> lockAllByIdIn(@Param("ids") Collection<Long> ids);

    List<ProductVariant> findByIdIn(Collection<Long> ids);

    long countByProductId(Long productId);

    /** state: ALL, LOW, OUT (chỉ tính phiên bản ACTIVE). */
    @Query("select v from ProductVariant v join v.product p where "
            + "(lower(v.sku) like :q or p.nameSearch like :nq) and "
            + "(:state = 'ALL' or (v.status = vn.novatek.enums.CatalogStatus.ACTIVE and "
            + "((:state = 'OUT' and v.stock = 0) or (:state = 'LOW' and v.stock > 0 "
            + "and v.stock <= coalesce(v.lowStockThreshold, :def)))))")
    Page<ProductVariant> searchInventory(@Param("q") String q, @Param("nq") String nq,
                                         @Param("state") String state, @Param("def") int def, Pageable pageable);

    @Query("select count(v) from ProductVariant v where v.status = vn.novatek.enums.CatalogStatus.ACTIVE "
            + "and v.stock > 0 and v.stock <= coalesce(v.lowStockThreshold, :def)")
    long countLow(@Param("def") int def);

    @Query("select count(v) from ProductVariant v where v.status = vn.novatek.enums.CatalogStatus.ACTIVE and v.stock = 0")
    long countOut();

    @Query("select v from ProductVariant v where v.status = vn.novatek.enums.CatalogStatus.ACTIVE and "
            + "v.stock <= coalesce(v.lowStockThreshold, :def) order by v.stock asc, v.id asc")
    List<ProductVariant> findAlerts(@Param("def") int def, Pageable pageable);
}
