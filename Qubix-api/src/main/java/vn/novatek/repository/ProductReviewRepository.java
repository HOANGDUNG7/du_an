package vn.novatek.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.novatek.entity.ProductReview;

public interface ProductReviewRepository extends JpaRepository<ProductReview, Long> {

    Optional<ProductReview> findByOrderItemId(Long orderItemId);

    boolean existsByOrderItemId(Long orderItemId);

    List<ProductReview> findByOrderIdIn(Collection<Long> orderIds);

    List<ProductReview> findByOrderItemIdIn(Collection<Long> orderItemIds);

    List<ProductReview> findByProductIdOrderByCreatedAtDescIdDesc(Long productId);

    @Query("select r from ProductReview r where r.productId = :productId "
            + "and (:rating is null or r.rating = :rating) "
            + "and (:hasComment = false or (r.comment is not null and r.comment <> '')) "
            + "and (:hasImages = false or (r.imagesJson is not null and r.imagesJson <> ''))")
    Page<ProductReview> searchByProduct(@Param("productId") Long productId,
                                        @Param("rating") Integer rating,
                                        @Param("hasComment") boolean hasComment,
                                        @Param("hasImages") boolean hasImages,
                                        Pageable pageable);

    List<ProductReview> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    @Query("select r from ProductReview r where (:rating is null or r.rating = :rating) "
            + "and (:q is null or lower(r.authorName) like :q or lower(coalesce(r.comment, '')) like :q or lower(coalesce(r.variantName, '')) like :q)")
    Page<ProductReview> searchAdmin(@Param("q") String q, @Param("rating") Integer rating, Pageable pageable);
}
