package vn.novatek.repository.spec;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.data.jpa.domain.Specification;
import vn.novatek.common.Texts;
import vn.novatek.entity.Brand;
import vn.novatek.entity.Category;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductSpec;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.CatalogStatus;

public final class ProductSpecs {
    private ProductSpecs() {}

    /**
     * Điều kiện hiển thị cho khách: sản phẩm ACTIVE, có phiên bản ACTIVE (minPrice khác null),
     * danh mục và danh mục cha đều ACTIVE. Kèm các bộ lọc tùy chọn của trang danh sách.
     */
    public static Specification<Product> storefront(String q, String category, List<String> brands,
                                                    Long minPrice, Long maxPrice, boolean inStock,
                                                    boolean nameFirst) {
        return storefront(q, category, brands, minPrice, maxPrice, inStock, nameFirst, Map.of());
    }

    public static Specification<Product> storefront(String q, String category, List<String> brands,
                                                    Long minPrice, Long maxPrice, boolean inStock,
                                                    boolean nameFirst, Map<String, List<String>> specFilters) {
        return (r, cq, cb) -> {
            Join<Product, Category> c = r.join("category");
            Join<Category, Category> parent = c.join("parent", JoinType.LEFT);
            List<Predicate> ps = new ArrayList<>();
            ps.add(cb.equal(r.get("status"), CatalogStatus.ACTIVE));
            ps.add(cb.isNotNull(r.get("minPrice")));
            ps.add(cb.equal(c.get("status"), CatalogStatus.ACTIVE));
            ps.add(cb.or(cb.isNull(parent.get("id")), cb.equal(parent.get("status"), CatalogStatus.ACTIVE)));

            if (q != null && !q.isBlank()) {
                Join<Product, Brand> b = r.join("brand");
                String like = Texts.likeContains(Texts.normalize(q));
                ps.add(cb.or(cb.like(r.get("nameSearch"), like), cb.like(b.get("nameSearch"), like)));
            }
            if (category != null && !category.isBlank()) {
                ps.add(cb.or(cb.equal(c.get("slug"), category), cb.equal(parent.get("slug"), category)));
            }
            if (brands != null && !brands.isEmpty()) {
                Join<Product, Brand> b2 = r.join("brand");
                ps.add(b2.get("slug").in(brands));
            }
            if (minPrice != null) ps.add(cb.greaterThanOrEqualTo(r.<Long>get("minPrice"), minPrice));
            if (maxPrice != null) ps.add(cb.lessThanOrEqualTo(r.<Long>get("minPrice"), maxPrice));
            if (inStock) ps.add(cb.isTrue(r.get("inStock")));
            if (specFilters != null && !specFilters.isEmpty()) {
                for (Map.Entry<String, List<String>> entry : specFilters.entrySet()) {
                    String key = entry.getKey();
                    List<String> values = entry.getValue();
                    if (key == null || key.isBlank() || values == null || values.isEmpty()) continue;
                    Subquery<Long> specSq = cq.subquery(Long.class);
                    Root<ProductSpec> sp = specSq.from(ProductSpec.class);
                    List<Predicate> valPreds = new ArrayList<>();
                    for (String val : values) {
                        if (val == null || val.isBlank()) continue;
                        String trimmed = val.trim().toLowerCase(Locale.ROOT);
                        valPreds.add(cb.like(cb.lower(sp.get("specValue")), "%" + trimmed + "%"));
                        // Hỗ trợ khớp trường hợp "16GB" <-> "16 GB"
                        if (trimmed.matches("\\d+(gb|tb)")) {
                            String spaced = trimmed.replaceAll("(gb|tb)$", " $1");
                            valPreds.add(cb.like(cb.lower(sp.get("specValue")), "%" + spaced + "%"));
                        }
                    }
                    if (!valPreds.isEmpty()) {
                        specSq.select(sp.<Long>get("id")).where(
                                cb.equal(sp.get("product"), r),
                                cb.equal(cb.lower(sp.get("specName")), key.trim().toLowerCase(Locale.ROOT)),
                                cb.or(valPreds.toArray(new Predicate[0])));
                        ps.add(cb.exists(specSq));
                    }
                }
            }
            if (nameFirst && q != null && !q.isBlank() && cq.getResultType() != Long.class) {
                // sort=relevance có từ khóa: khớp tên đứng trước khớp thương hiệu, rồi theo thứ tự biên tập
                String like = Texts.likeContains(Texts.normalize(q));
                cq.orderBy(cb.asc(cb.selectCase().when(cb.like(r.get("nameSearch"), like), 0).otherwise(1)),
                        cb.asc(r.get("sortOrder")), cb.asc(r.get("id")));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
    }

    /** Bộ lọc của trang quản trị: stock = LOW | OUT | null. */
    public static Specification<Product> admin(String q, Long categoryId, Long brandId, CatalogStatus status,
                                               String stock, int defaultThreshold) {
        return (r, cq, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (q != null && !q.isBlank()) {
                String nq = Texts.likeContains(Texts.normalize(q));
                String rawLike = Texts.likeContains(q);
                Subquery<Long> skuSq = cq.subquery(Long.class);
                Root<ProductVariant> sv = skuSq.from(ProductVariant.class);
                skuSq.select(sv.<Long>get("id")).where(
                        cb.equal(sv.get("product"), r),
                        cb.like(cb.lower(sv.get("sku")), rawLike));
                ps.add(cb.or(
                        cb.like(r.get("nameSearch"), nq),
                        cb.like(cb.lower(r.get("slug")), rawLike),
                        cb.exists(skuSq)));
            }
            if (categoryId != null) {
                Join<Product, Category> c = r.join("category");
                Join<Category, Category> parent = c.join("parent", JoinType.LEFT);
                ps.add(cb.or(cb.equal(c.get("id"), categoryId), cb.equal(parent.get("id"), categoryId)));
            }
            if (brandId != null) ps.add(cb.equal(r.get("brand").get("id"), brandId));
            if (status != null) ps.add(cb.equal(r.get("status"), status));
            if ("OUT".equals(stock)) {
                ps.add(cb.isNotNull(r.get("minPrice")));
                ps.add(cb.isFalse(r.get("inStock")));
            } else if ("LOW".equals(stock)) {
                Subquery<Long> sq = cq.subquery(Long.class);
                Root<ProductVariant> v = sq.from(ProductVariant.class);
                sq.select(v.<Long>get("id")).where(
                        cb.equal(v.get("product"), r),
                        cb.equal(v.get("status"), CatalogStatus.ACTIVE),
                        cb.greaterThan(v.<Integer>get("stock"), 0),
                        cb.lessThanOrEqualTo(v.<Integer>get("stock"),
                                cb.coalesce(v.<Integer>get("lowStockThreshold"), defaultThreshold)));
                ps.add(cb.exists(sq));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
    }
}
