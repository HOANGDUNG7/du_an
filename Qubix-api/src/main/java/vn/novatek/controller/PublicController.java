package vn.novatek.controller;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.common.PageResponse;
import vn.novatek.dto.CatalogDto.*;
import vn.novatek.dto.ConfigDto.PublicConfig;
import vn.novatek.service.CatalogService;
import vn.novatek.service.SettingsService;

/** API công khai cho storefront (không cần đăng nhập). */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PublicController {
    private final CatalogService catalog;
    private final SettingsService settings;

    @GetMapping("/config/public")
    public PublicConfig config() {
        return settings.publicConfig();
    }

    @GetMapping("/categories")
    public List<CategoryNode> categories() {
        return catalog.categoryTree();
    }

    @GetMapping("/brands")
    public List<BrandItem> brands(@RequestParam(required = false) String category) {
        return catalog.brands(category);
    }

    @GetMapping("/products")
    public PageResponse<ProductListItem> products(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) List<String> brand,
            @RequestParam(required = false) Long minPrice,
            @RequestParam(required = false) Long maxPrice,
            @RequestParam(defaultValue = "false") boolean inStock,
            @RequestParam(defaultValue = "relevance") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(required = false) List<String> spec) {
        return catalog.products(new ProductQuery(q, category, brand, minPrice, maxPrice, inStock, sort, page, size, spec));
    }

    @GetMapping("/products/facets")
    public List<SpecFacetDto> facets(@RequestParam(required = false) String category) {
        return catalog.facets(category);
    }

    @GetMapping("/products/compare")
    public List<ProductDetail> compare(
            @RequestParam(required = false) List<Long> ids,
            @RequestParam(required = false) List<String> slugs) {
        if (ids != null && !ids.isEmpty()) {
            return catalog.compareByIds(ids);
        }
        return catalog.compare(slugs);
    }

    @GetMapping("/products/mega-preview")
    public List<MegaMenuProductItem> megaPreview(
            @RequestParam String category,
            @RequestParam(defaultValue = "5") int size) {
        return catalog.megaMenuProducts(category, size);
    }

    @GetMapping("/products/{slug}")
    public ProductDetail product(@PathVariable String slug) {
        return catalog.detail(slug);
    }

    @GetMapping("/products/{slug}/related")
    public List<ProductListItem> related(@PathVariable String slug) {
        return catalog.related(slug);
    }
}
