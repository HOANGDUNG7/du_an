package vn.novatek.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.Brand;
import vn.novatek.enums.CatalogStatus;

public interface BrandRepository extends JpaRepository<Brand, Long> {
    List<Brand> findByStatusOrderByNameAsc(CatalogStatus status);

    List<Brand> findByNameSearchContainingOrderByNameAsc(String q);

    Optional<Brand> findBySlug(String slug);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);

    boolean existsBySlugAndIdNot(String slug, Long id);
}
