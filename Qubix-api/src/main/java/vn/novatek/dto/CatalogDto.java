package vn.novatek.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import vn.novatek.enums.CatalogStatus;

public final class CatalogDto {
    private CatalogDto() {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CategoryNode(Long id, String name, String slug, String description, List<CategoryNode> children) {}

    public record BrandItem(Long id, String name, String slug, long productCount, String logoUrl) {}

    public record VariantBrief(Long id, String name, String colorName, String colorHex,
                               long price, Long salePrice, int stock) {}

    public record VariantDetail(Long id, String sku, String name, String colorName, String colorHex,
                                long price, Long salePrice, int stock, CatalogStatus status, String imageUrl,
                                String imageOverrideUrl,
                                List<Long> attributeValueIds) {}

    public record ProductListItem(Long id, String slug, String name, String brandName, String brandSlug,
                                  String categorySlug, String parentCategorySlug, String thumbnailUrl,
                                  Long minPrice, Long minListPrice, boolean inStock, int soldCount,
                                  Instant createdAt, List<VariantBrief> variants,
                                  double ratingAvg, int reviewCount) {
        public ProductListItem(Long id, String slug, String name, String brandName, String brandSlug,
                               String categorySlug, String parentCategorySlug, String thumbnailUrl,
                               Long minPrice, Long minListPrice, boolean inStock, int soldCount,
                               Instant createdAt, List<VariantBrief> variants) {
            this(id, slug, name, brandName, brandSlug, categorySlug, parentCategorySlug, thumbnailUrl,
                    minPrice, minListPrice, inStock, soldCount, createdAt, variants, 0.0, 0);
        }
    }

    public record BrandRef(Long id, String name, String slug) {}

    public record MegaMenuProductItem(Long id, String name, String slug, String categorySlug, String thumbnailUrl,
                                      Instant createdAt, boolean pinnedInMenu) {
        public MegaMenuProductItem(Long id, String name, String slug, String categorySlug, String thumbnailUrl,
                                   Instant createdAt) {
            this(id, name, slug, categorySlug, thumbnailUrl, createdAt, false);
        }
    }

    public record CatRef(String name, String slug) {}

    public record ImageDto(String url, String alt) {}

    public record SpecDto(String name, String value) {}

    public record SpecFacetDto(String name, List<String> values) {}

    public record ProductAttributeImageDto(Long id, String url, String alt, int sortOrder) {}

    public record ProductAttributeValueDto(Long id, String value, String colorHex, int sortOrder, boolean active,
                                           List<ProductAttributeImageDto> images) {}

    public record ProductAttributeDto(Long id, String code, String name, int sortOrder, String displayType,
                                      List<ProductAttributeValueDto> values) {}

    public record ProductDetail(Long id, String slug, String name, String brandName, String brandSlug,
                                String categorySlug, String parentCategorySlug, String thumbnailUrl,
                                Long minPrice, Long minListPrice, boolean inStock, int soldCount,
                                Instant createdAt, List<VariantDetail> variants, String description,
                                BrandRef brand, CatRef category, CatRef parentCategory,
                                List<ImageDto> images, List<SpecDto> specs, List<ProductAttributeDto> attributes,
                                double ratingAvg, int reviewCount) {
        public ProductDetail(Long id, String slug, String name, String brandName, String brandSlug,
                             String categorySlug, String parentCategorySlug, String thumbnailUrl,
                             Long minPrice, Long minListPrice, boolean inStock, int soldCount,
                             Instant createdAt, List<VariantDetail> variants, String description,
                             BrandRef brand, CatRef category, CatRef parentCategory,
                             List<ImageDto> images, List<SpecDto> specs, List<ProductAttributeDto> attributes) {
            this(id, slug, name, brandName, brandSlug, categorySlug, parentCategorySlug, thumbnailUrl,
                    minPrice, minListPrice, inStock, soldCount, createdAt, variants, description,
                    brand, category, parentCategory, images, specs, attributes, 0.0, 0);
        }
    }

    /** Tham số lọc của GET /products. */
    public record ProductQuery(String q, String category, List<String> brand, Long minPrice, Long maxPrice,
                               boolean inStock, String sort, int page, int size, List<String> specs) {
        public ProductQuery(String q, String category, List<String> brand, Long minPrice, Long maxPrice,
                            boolean inStock, String sort, int page, int size) {
            this(q, category, brand, minPrice, maxPrice, inStock, sort, page, size, List.of());
        }
    }
}
