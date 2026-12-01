package vn.novatek.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.PageResponse;
import vn.novatek.common.Texts;
import vn.novatek.dto.CatalogDto.*;
import vn.novatek.entity.Brand;
import vn.novatek.entity.Category;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.mapper.ProductMapper;
import vn.novatek.repository.BrandRepository;
import vn.novatek.repository.CategoryRepository;
import vn.novatek.repository.ProductRepository;
import vn.novatek.repository.spec.ProductSpecs;

/** API công khai cho storefront: chỉ trả dữ liệu đang hiển thị (ACTIVE). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CatalogService {
    private final CategoryRepository categories;
    private final BrandRepository brands;
    private final ProductRepository products;
    private final ProductMapper mapper;
    private final ProductAttributeService attributes;

    public List<CategoryNode> categoryTree() {
        List<Category> all = categories.findByStatusOrderBySortOrderAscIdAsc(CatalogStatus.ACTIVE);
        Map<Long, List<Category>> kids = new LinkedHashMap<>();
        for (Category c : all) {
            if (c.parentId() != null) kids.computeIfAbsent(c.parentId(), k -> new ArrayList<>()).add(c);
        }
        List<CategoryNode> out = new ArrayList<>();
        for (Category c : all) {
            if (c.parentId() != null) continue;   // danh mục con của cha đang ẩn không có cha trong danh sách nên không xuất hiện
            List<CategoryNode> children = kids.getOrDefault(c.getId(), List.of()).stream()
                    .map(k -> new CategoryNode(k.getId(), k.getName(), k.getSlug(), nz(k.getDescription()), null))
                    .toList();
            out.add(new CategoryNode(c.getId(), c.getName(), c.getSlug(), nz(c.getDescription()), children));
        }
        return out;
    }

    public List<BrandItem> brands(String category) {
        List<BrandItem> out = new ArrayList<>();
        for (Brand b : brands.findByStatusOrderByNameAsc(CatalogStatus.ACTIVE)) {
            long n = products.count(ProductSpecs.storefront(null, blankToNull(category), List.of(b.getSlug()),
                    null, null, false, false));
            if (n > 0) out.add(new BrandItem(b.getId(), b.getName(), b.getSlug(), n, b.getLogoUrl()));
        }
        return out;
    }

    public PageResponse<ProductListItem> products(ProductQuery q) {
        String sort = q.sort() == null ? "relevance" : q.sort();
        boolean hasQ = q.q() != null && !q.q().isBlank();
        int page = Math.max(q.page(), 0);
        int size = Math.min(Math.max(q.size(), 1), 60);
        Sort byId = Sort.by(Sort.Direction.ASC, "id");
        Pageable pageable = switch (sort) {
            case "newest" -> PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
            case "bestseller" -> PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "soldCount").and(byId));
            case "price_asc" -> PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "minPrice").and(byId));
            case "price_desc" -> PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "minPrice").and(byId));
            default -> hasQ ? PageRequest.of(page, size)   // thứ tự do Specification quyết định (khớp tên trước)
                    : PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "sortOrder", "id"));
        };
        boolean nameFirst = !List.of("newest", "bestseller", "price_asc", "price_desc").contains(sort);
        Map<String, List<String>> specFilters = parseSpecFilters(q.specs());
        Page<Product> res = products.findAll(ProductSpecs.storefront(q.q(), blankToNull(q.category()), q.brand(),
                q.minPrice(), q.maxPrice(), q.inStock(), nameFirst, specFilters), pageable);
        return PageResponse.of(res, this::toListItem);
    }

    /** Trả chi tiết tối đa 3 sản phẩm đang hiển thị theo danh sách ID (1 lần gọi API). */
    public List<ProductDetail> compareByIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        List<Long> unique = ids.stream()
                .filter(java.util.Objects::nonNull)
                .distinct()
                .limit(3)
                .toList();
        var spec = ProductSpecs.storefront(null, null, null, null, null, false, false)
                .and((r, q, cb) -> r.get("id").in(unique));
        Map<Long, Product> byId = products.findAll(spec).stream()
                .collect(java.util.stream.Collectors.toMap(Product::getId, p -> p));
        List<ProductDetail> out = new ArrayList<>();
        for (Long id : unique) {
            Product p = byId.get(id);
            if (p != null) out.add(toDetail(p));
        }
        return out;
    }

    /** Trả chi tiết tối đa 3 sản phẩm đang hiển thị theo danh sách slug (1 lần gọi API). */
    public List<ProductDetail> compare(List<String> slugs) {
        if (slugs == null || slugs.isEmpty()) return List.of();
        List<String> unique = slugs.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .distinct()
                .limit(3)
                .toList();
        List<ProductDetail> out = new ArrayList<>();
        for (String slug : unique) {
            try {
                out.add(detail(slug));
            } catch (ApiException ignored) {
                // bỏ qua sản phẩm đã ẩn/không tồn tại để trang so sánh không bị lỗi trắng trang
            }
        }
        return out;
    }

    /**
     * Trích xuất bộ lọc thông số động (facets) theo từng danh mục cụ thể từ bảng product_specs:
     * - Chỉ trả về khi đã chọn danh mục (tránh lộ thông số Laptop ở trang "Tất cả sản phẩm").
     * - Lọc bỏ các thông số vụn (Chip AI, Loại RAM, Số khe RAM...) và chuẩn hóa viết hoa thuật ngữ.
     * - Gộp sạch giá trị trùng lặp (VD: "16GB" và "16 GB DDR5" -> "16GB"), giới hạn 5 nhóm chính.
     */
    public List<SpecFacetDto> facets(String category) {
        String cat = blankToNull(category);
        if (cat == null) return List.of();
        List<Product> visible = products.findAll(
                ProductSpecs.storefront(null, cat, null, null, null, false, false));
        if (visible.isEmpty()) return List.of();

        String catGroup = detectFacetCategoryGroup(cat);
        Map<String, String> canonicalName = new LinkedHashMap<>();
        Map<String, Map<String, String>> valuesByKey = new LinkedHashMap<>();

        for (Product p : visible) {
            for (var spec : p.getSpecs()) {
                String name = blankToNull(spec.getSpecName());
                String rawVal = blankToNull(spec.getSpecValue());
                if (name == null || rawVal == null) continue;
                String normKey = Texts.normalize(name);
                if (isNoisyFacetKey(catGroup, normKey)) continue;
                canonicalName.putIfAbsent(normKey, formatFacetLabel(name));
                String cleaned = normalizeFacetValue(normKey, rawVal);
                String dedupKey = Texts.normalize(cleaned).replace(" ", "");
                valuesByKey.computeIfAbsent(normKey, k -> new LinkedHashMap<>()).putIfAbsent(dedupKey, cleaned);
            }
        }

        return valuesByKey.entrySet().stream()
                .filter(e -> !e.getValue().isEmpty())
                .sorted(java.util.Comparator
                        .comparingInt((Map.Entry<String, Map<String, String>> e) -> facetPriority(catGroup, e.getKey()))
                        .thenComparing((a, b) -> Integer.compare(b.getValue().size(), a.getValue().size())))
                .limit(5)
                .map(e -> new SpecFacetDto(
                        canonicalName.get(e.getKey()),
                        e.getValue().values().stream().sorted(String.CASE_INSENSITIVE_ORDER).limit(10).toList()))
                .toList();
    }

    private static String detectFacetCategoryGroup(String slug) {
        String s = Texts.normalize(slug == null ? "" : slug).replace(" ", "-");
        if (s.contains("laptop") || s.contains("lap-top")) return "laptop";
        if (s.contains("ban-phim") || s.contains("keyboard")) return "keyboard";
        if (s.contains("chuot") || s.contains("mouse")) {
            if (s.contains("lot-chuot")) return "accessory";
            return "mouse";
        }
        if (s.contains("phu-kien") || s.contains("balo") || s.contains("tui-chong-soc") || s.contains("lot-chuot")) {
            return "accessory";
        }
        return "";
    }

    private static boolean isNoisyFacetKey(String catGroup, String normKey) {
        if (normKey.contains("chip ai")
                || normKey.contains("npu")
                || normKey.contains("loai ram")
                || normKey.contains("so khe")
                || normKey.contains("khe cam")
                || normKey.contains("bus ram")
                || normKey.contains("cong giao tiep")
                || normKey.contains("bao hanh")
                || normKey.contains("xuat xu")
                || normKey.contains("phu kien")
                || normKey.contains("trong hop")
                || normKey.contains("webcam")
                || normKey.contains("am thanh")
                || normKey.contains("bao mat")
                || normKey.contains("he dieu hanh")
                || normKey.contains("touchpad")) {
            return true;
        }
        return switch (catGroup) {
            case "laptop" -> normKey.equals("pin")
                    || normKey.contains("dung luong pin")
                    || normKey.contains("cong sac")
                    || normKey.contains("ban phim")
                    || normKey.contains("trong luong");
            case "keyboard" -> normKey.contains("cpu")
                    || normKey.contains("ram")
                    || normKey.contains("o cung")
                    || normKey.contains("card do hoa")
                    || normKey.contains("man hinh")
                    || normKey.contains("dpi")
                    || normKey.contains("cam bien");
            case "mouse" -> normKey.contains("cpu")
                    || normKey.contains("ram")
                    || normKey.contains("o cung")
                    || normKey.contains("card do hoa")
                    || normKey.contains("man hinh")
                    || normKey.contains("layout")
                    || normKey.contains("hot-swap")
                    || normKey.contains("hotswap")
                    || normKey.contains("keycap")
                    || normKey.contains("khoang cach");
            case "accessory" -> normKey.contains("cpu")
                    || normKey.contains("ram")
                    || normKey.contains("o cung")
                    || normKey.contains("card do hoa")
                    || normKey.contains("man hinh")
                    || normKey.contains("dpi")
                    || normKey.contains("cam bien")
                    || normKey.contains("hot-swap")
                    || normKey.contains("hotswap");
            default -> false;
        };
    }

    public static String formatFacetLabel(String raw) {
        String s = raw.trim().replaceAll("\\s+", " ");
        if (s.isEmpty()) return s;
        s = Character.toUpperCase(s.charAt(0)) + s.substring(1);
        for (String term : List.of("CPU", "RAM", "SSD", "HDD", "VGA", "GPU", "DPI", "LED", "RGB", "USB", "AI", "IPS", "OLED")) {
            s = s.replaceAll("(?i)\\b" + term + "\\b", term);
        }
        s = s.replaceAll("(?i)\\bhot[-\\s]?swap\\b", "Hot-swap");
        return s;
    }

    public static String normalizeFacetValue(String normKey, String rawVal) {
        String collapsed = rawVal.trim().replaceAll("\\s+", " ");
        if (normKey.contains("ram")) {
            var m = java.util.regex.Pattern.compile("(?i)\\b(\\d+)\\s*GB\\b").matcher(collapsed);
            if (m.find()) return m.group(1) + "GB";
        }
        if (normKey.contains("ssd") || normKey.contains("o cung") || normKey.contains("luu tru")) {
            var m = java.util.regex.Pattern.compile("(?i)\\b(\\d+)\\s*(TB|GB)\\b").matcher(collapsed);
            if (m.find()) return m.group(1) + m.group(2).toUpperCase(java.util.Locale.ROOT);
        }
        if (normKey.contains("cpu") || normKey.contains("vi xu ly") || normKey.contains("chip")) {
            var m = java.util.regex.Pattern.compile("(?i)\\b(Core\\s+Ultra\\s+[579]|Core\\s+i[3579]|Ryzen\\s+[3579]|Apple\\s+M\\d+(?:\\s+(?:Pro|Max|Ultra))?)\\b")
                    .matcher(collapsed);
            if (m.find()) return m.group(1).replaceAll("\\s+", " ");
        }
        return collapsed;
    }

    public static Map<String, List<String>> parseSpecFilters(List<String> rawSpecs) {
        if (rawSpecs == null || rawSpecs.isEmpty()) return Map.of();
        Map<String, List<String>> out = new LinkedHashMap<>();
        for (String item : rawSpecs) {
            if (item == null) continue;
            int idx = item.indexOf(':');
            if (idx <= 0 || idx >= item.length() - 1) continue;
            String key = item.substring(0, idx).trim();
            String val = item.substring(idx + 1).trim();
            if (!key.isEmpty() && !val.isEmpty()) {
                out.computeIfAbsent(key, k -> new ArrayList<>()).add(val);
            }
        }
        return out;
    }

    private static int facetPriority(String catGroup, String normKey) {
        return switch (catGroup) {
            case "keyboard" -> {
                if (normKey.contains("layout")) yield 1;
                if (normKey.contains("ket noi")) yield 2;
                if (normKey.contains("hot-swap") || normKey.contains("hotswap")) yield 3;
                if (normKey.contains("den nen") || normKey.contains("den led") || normKey.contains("led")) yield 4;
                if (normKey.contains("keycap")) yield 5;
                yield 20;
            }
            case "mouse" -> {
                if (normKey.contains("ket noi")) yield 1;
                if (normKey.contains("cam bien")) yield 2;
                if (normKey.contains("trong luong")) yield 3;
                if (normKey.contains("dpi") || normKey.contains("do phan giai")) yield 4;
                if (normKey.contains("pin")) yield 5;
                yield 20;
            }
            case "accessory" -> {
                if (normKey.contains("loai phu kien")) yield 1;
                if (normKey.contains("tuong thich")) yield 2;
                if (normKey.contains("chat lieu")) yield 3;
                if (normKey.contains("kich thuoc")) yield 4;
                yield 20;
            }
            default -> {
                if (normKey.contains("cpu") || normKey.contains("vi xu ly")) yield 1;
                if (normKey.contains("ram")) yield 2;
                if (normKey.contains("ssd") || normKey.contains("o cung") || normKey.contains("luu tru")) yield 3;
                if (normKey.contains("vga") || normKey.contains("gpu") || normKey.contains("do hoa") || normKey.contains("card")) yield 4;
                if (normKey.contains("man hinh") || normKey.contains("kich thuoc")) yield 5;
                if (normKey.contains("ket noi") || normKey.contains("layout") || normKey.contains("switch") || normKey.contains("dpi")) yield 6;
                if (normKey.contains("trong luong") || normKey.contains("chat lieu") || normKey.contains("chong nuoc") || normKey.contains("led")) yield 7;
                yield 20;
            }
        };
    }

    public List<ProductListItem> visibleProductCards(List<Long> productIds) {
        if (productIds.isEmpty()) return List.of();
        Map<Long, Product> visible = products.findAll(ProductSpecs.storefront(null, null, null, null, null, false, false)
                        .and((root, query, cb) -> root.get("id").in(productIds)))
                .stream().collect(java.util.stream.Collectors.toMap(Product::getId, product -> product));
        return productIds.stream().map(visible::get).filter(java.util.Objects::nonNull).map(this::toListItem).toList();
    }

    public List<ProductListItem> categoryProductCards(Long categoryId, int size) {
        Category category = categories.findById(categoryId).orElse(null);
        if (category == null || category.getStatus() != CatalogStatus.ACTIVE) return List.of();
        if (category.getParent() != null && category.getParent().getStatus() != CatalogStatus.ACTIVE) return List.of();
        ProductQuery query = new ProductQuery(null, category.getSlug(), null, null, null, false,
                "bestseller", 0, size);
        return products(query).content();
    }

    /**
     * Payload nhẹ cho Mega Menu ở Header (Hybrid Ghim thủ công + Tự động):
     * Ưu tiên sản phẩm được ghim (pinnedInMenu DESC), sau đó mới nhất (createdAt DESC, id DESC), giới hạn Top 5.
     */
    public List<MegaMenuProductItem> megaMenuProducts(String categorySlug, int size) {
        int limit = Math.min(Math.max(size, 1), 10);
        Pageable pageable = PageRequest.of(0, limit,
                Sort.by(Sort.Direction.DESC, "pinnedInMenu", "createdAt", "id"));
        Page<Product> res = products.findAll(
                ProductSpecs.storefront(null, blankToNull(categorySlug), null, null, null, false, false),
                pageable);
        return res.getContent().stream()
                .map(p -> new MegaMenuProductItem(
                        p.getId(),
                        p.getName(),
                        p.getSlug(),
                        p.getCategory().getSlug(),
                        thumb(p),
                        p.getCreatedAt(),
                        p.isPinnedInMenu()))
                .toList();
    }

    public ProductDetail detail(String slug) {
        return toDetail(findVisible(slug));
    }

    private ProductDetail toDetail(Product p) {
        Category c = p.getCategory();
        Category parent = c.getParent();
        List<ProductVariant> active = activeVariants(p);
        return new ProductDetail(p.getId(), p.getSlug(), p.getName(), p.getBrand().getName(), p.getBrand().getSlug(),
                c.getSlug(), parent == null ? null : parent.getSlug(), thumb(p), p.getMinPrice(), p.getMinListPrice(),
                p.isInStock(), p.getSoldCount(), p.getCreatedAt(), mapper.toDetails(active), nz(p.getDescription()),
                new BrandRef(p.getBrand().getId(), p.getBrand().getName(), p.getBrand().getSlug()),
                new CatRef(c.getName(), c.getSlug()),
                parent == null ? null : new CatRef(parent.getName(), parent.getSlug()),
                p.getImages().stream().map(mapper::toImage).toList(),
                p.getSpecs().stream().map(mapper::toSpec).toList(),
                attributes.toDtos(p, active),
                p.getRatingAvg(), p.getReviewCount());
    }

    /** Tối đa 10 sản phẩm cùng nhóm danh mục, ưu tiên bán chạy, loại trừ chính nó. */
    public List<ProductListItem> related(String slug) {
        Product p = findVisible(slug);
        Category c = p.getCategory();
        String group = c.getParent() != null ? c.getParent().getSlug() : c.getSlug();
        Long self = p.getId();
        var spec = ProductSpecs.storefront(null, group, null, null, null, false, false)
                .and((r, q, cb) -> cb.notEqual(r.get("id"), self));
        return products.findAll(spec, PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "soldCount").and(Sort.by("id"))))
                .getContent().stream().map(this::toListItem).toList();
    }

    // ---------- helpers ----------
    private Product findVisible(String slug) {
        var spec = ProductSpecs.storefront(null, null, null, null, null, false, false)
                .and((r, q, cb) -> cb.equal(r.get("slug"), slug));
        return products.findOne(spec).orElseThrow(ApiException::notFound);
    }

    private ProductListItem toListItem(Product p) {
        Category c = p.getCategory();
        Category parent = c.getParent();
        return new ProductListItem(p.getId(), p.getSlug(), p.getName(), p.getBrand().getName(), p.getBrand().getSlug(),
                c.getSlug(), parent == null ? null : parent.getSlug(), thumb(p), p.getMinPrice(), p.getMinListPrice(),
                p.isInStock(), p.getSoldCount(), p.getCreatedAt(), mapper.toBriefs(activeVariants(p)),
                p.getRatingAvg(), p.getReviewCount());
    }

    private List<ProductVariant> activeVariants(Product p) {
        return p.getVariants().stream().filter(v -> v.getStatus() == CatalogStatus.ACTIVE).toList();
    }

    private static String thumb(Product p) {
        return p.getImages().isEmpty() ? null : p.getImages().get(0).getUrl();
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }

    private static String blankToNull(String s) {
        return Texts.blankToNull(s);
    }
}
