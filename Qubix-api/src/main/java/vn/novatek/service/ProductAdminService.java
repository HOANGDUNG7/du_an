package vn.novatek.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.common.ApiException;
import vn.novatek.common.PageResponse;
import vn.novatek.common.Texts;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.dto.CatalogDto.SpecDto;
import vn.novatek.entity.*;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.enums.MovementType;
import vn.novatek.mapper.ProductMapper;
import vn.novatek.repository.*;
import vn.novatek.repository.spec.ProductSpecs;
import vn.novatek.security.AuthUser;

/** Thêm, sửa, xóa sản phẩm, phiên bản, ảnh (giống khu Catalog của OpenCart) kèm các quy tắc nghiệp vụ. */
@Service
@RequiredArgsConstructor
public class ProductAdminService {
    private static final int MAX_IMAGES = 8;
    private static final Pattern SKU_PATTERN = Pattern.compile("^[A-Z0-9-]{3,50}$");

    private final ProductRepository products;
    private final ProductVariantRepository variants;
    private final CategoryRepository categories;
    private final BrandRepository brands;
    private final StockMovementRepository movements;
    private final OrderItemRepository orderItems;
    private final CartItemRepository carts;
    private final InventoryService inventory;
    private final ProductSyncService sync;
    private final ProductAttributeService attributes;
    private final FileStorageService files;
    private final ProductMapper mapper;
    private final AppProperties props;

    // =====================================================================
    // Sản phẩm
    // =====================================================================

    @Transactional(readOnly = true)
    public PageResponse<ProductAdminItem> list(String q, Long categoryId, Long brandId, String status, String stock,
                                               int page, int size) {
        CatalogStatus st = parseStatus(status);
        String sk = stock == null || stock.isBlank() ? null : stock.toUpperCase();
        Page<Product> res = products.findAll(
                ProductSpecs.admin(q, categoryId, brandId, st, sk, props.defaultLowStockThreshold()),
                Texts.page(page, size, Sort.by(Sort.Direction.DESC, "updatedAt", "id")));
        return PageResponse.of(res, this::toItem);
    }

    @Transactional(readOnly = true)
    public ProductAdminDetail get(Long id) {
        return detail(find(id));
    }

    /** Sản phẩm mới luôn ở trạng thái HIDDEN (nháp) và phải có ít nhất một phiên bản. */
    @Transactional
    public ProductAdminDetail create(ProductCreateRequest r, AuthUser admin) {
        Category cat = categories.findById(r.categoryId())
                .orElseThrow(() -> ApiException.invalid("categoryId", "Danh mục không tồn tại."));
        Brand brand = brands.findById(r.brandId())
                .orElseThrow(() -> ApiException.invalid("brandId", "Thương hiệu không tồn tại."));
        VariantCreateRequest vr = r.variant();

        Product p = new Product();
        p.setName(r.name().trim());
        p.setSlug(uniqueSlug(r.name(), null));
        p.setNameSearch(Texts.normalize(r.name()));
        p.setDescription(Texts.blankToNull(r.description()));
        p.setCategory(cat);
        p.setBrand(brand);
        p.setStatus(CatalogStatus.HIDDEN);
        p.setSortOrder(r.sortOrder() == null ? 0 : r.sortOrder());
        p.setPinnedInMenu(Boolean.TRUE.equals(r.pinnedInMenu()));
        p.setUpdatedByName(admin.fullName());
        replaceSpecs(p, r.specs());
        products.saveAndFlush(p);
        List<VariantCreateRequest> variantRequests = new ArrayList<>();
        if (vr != null) variantRequests.add(vr);
        if (r.additionalVariants() != null) variantRequests.addAll(r.additionalVariants());
        java.util.Set<String> skus = new java.util.HashSet<>();
        List<ProductVariant> newVariants = new ArrayList<>();
        for (VariantCreateRequest variantRequest : variantRequests) {
            String normalizedSku = checkVariant(variantRequest.sku(), variantRequest.price(), variantRequest.promoPrice(), null);
            if (!skus.add(normalizedSku)) {
                throw ApiException.invalid("sku", "SKU đã tồn tại trong danh sách phiên bản.");
            }
            ProductVariant variant = newVariant(p, variantRequest, normalizedSku, admin);
            applyVariantAttributes(variant, variantRequest.attributeValueIds(),
                    variantRequest.configurationValueId(), variantRequest.colorValueId());
            newVariants.add(variant);
        }
        products.flush();
        Set<String> combinations = new HashSet<>();
        for (ProductVariant variant : newVariants) {
            variant.refreshAttributeCombinationKey();
            checkCombo(p, variant, null);
            if (!combinations.add(variant.getAttributeCombinationKey())) {
                throw ApiException.invalid("attributeValueIds", "Tổ hợp thuộc tính đã tồn tại trong danh sách phiên bản.");
            }
            p.getVariants().add(variant);
        }
        products.save(p);                       // cascade ghi cả phiên bản (IDENTITY nên đã có id)
        p.getVariants().forEach(v -> inventory.recordInit(v, Actor.of(admin)));
        sync.refresh(p);
        return detail(p);
    }

    @Transactional
    public ProductAdminDetail update(Long id, ProductUpdateRequest r, AuthUser admin) {
        Product p = find(id);
        Category cat = categories.findById(r.categoryId())
                .orElseThrow(() -> ApiException.invalid("categoryId", "Danh mục không tồn tại."));
        Brand brand = brands.findById(r.brandId())
                .orElseThrow(() -> ApiException.invalid("brandId", "Thương hiệu không tồn tại."));
        if (p.getStatus() == CatalogStatus.ACTIVE && brand.getStatus() != CatalogStatus.ACTIVE) {
            throw ApiException.invalid("brandId", "Sản phẩm đang bán không thể thuộc thương hiệu đang ẩn.");
        }
        p.setName(r.name().trim());              // slug giữ nguyên để không gãy liên kết đã chia sẻ
        p.setNameSearch(Texts.normalize(r.name()));
        p.setDescription(Texts.blankToNull(r.description()));
        p.setCategory(cat);
        p.setBrand(brand);
        if (r.sortOrder() != null) p.setSortOrder(r.sortOrder());
        if (r.pinnedInMenu() != null) p.setPinnedInMenu(r.pinnedInMenu());
        replaceSpecs(p, r.specs());
        touch(p, admin);
        return detail(p);
    }

    @Transactional
    public ProductAdminDetail setStatus(Long id, CatalogStatus to, AuthUser admin) {
        Product p = find(id);
        CatalogStatus from = p.getStatus();
        if (from == to) return detail(p);
        if (!lifecycleAllowed(from, to)) {
            throw ApiException.conflict("INVALID_TRANSITION", "Không thể chuyển sản phẩm sang trạng thái này.");
        }
        if (to == CatalogStatus.ACTIVE) {
            List<ProductVariant> activeVariants = p.getVariants().stream()
                    .filter(v -> v.getStatus() == CatalogStatus.ACTIVE).toList();
            if (activeVariants.isEmpty()) {
                throw ApiException.conflict("CANNOT_ACTIVATE", "Cần ít nhất một phiên bản đang bán.");
            }
            if (activeVariants.stream().anyMatch(v ->
                    v.getAttributeValues().stream().anyMatch(value -> !value.isActive()))) {
                throw ApiException.conflict("CANNOT_ACTIVATE", "SKU đang bán không thể sử dụng giá trị thuộc tính đã ẩn.");
            }
            if (p.getImages().isEmpty() && activeVariants.stream().anyMatch(v ->
                    v.getImageOverrideUrl() == null && (attributes.colorValue(v) == null || attributes.colorValue(v).getImages().isEmpty()))) {
                throw ApiException.conflict("CANNOT_ACTIVATE", "Cần ít nhất một hình ảnh cho sản phẩm hoặc cho từng màu đang bán.");
            }
            if (p.getBrand().getStatus() != CatalogStatus.ACTIVE) {
                throw ApiException.conflict("CANNOT_ACTIVATE", "Thương hiệu của sản phẩm đang bị ẩn.");
            }
        }
        p.setStatus(to);
        touch(p, admin);
        return detail(p);
    }

    /** Chỉ xóa cứng khi chưa từng có đơn và chưa có biến động tồn kho ngoài lần khởi tạo. */
    @Transactional
    public void delete(Long id) {
        Product p = find(id);
        if (orderItems.existsByProductId(id)) {
            throw ApiException.conflict("PRODUCT_HAS_ORDERS", "Sản phẩm đã có đơn hàng, chỉ có thể ẩn hoặc ngừng kinh doanh.");
        }
        for (ProductVariant v : p.getVariants()) {
            if (movements.existsByVariantIdAndTypeNot(v.getId(), MovementType.INIT)) {
                throw ApiException.conflict("PRODUCT_HAS_STOCK_HISTORY",
                        "Sản phẩm đã có biến động tồn kho, chỉ có thể ẩn hoặc ngừng kinh doanh.");
            }
        }
        List<Long> variantIds = p.getVariants().stream().map(ProductVariant::getId).toList();
        List<String> urls = new java.util.ArrayList<>(p.getImages().stream().map(ProductImage::getUrl).toList());
        p.getVariants().forEach(v -> urls.add(v.getImageOverrideUrl()));
        urls.addAll(attributes.imageUrls(p));
        variantIds.forEach(movements::deleteByVariantId);
        if (!variantIds.isEmpty()) carts.deleteByVariantIds(variantIds);
        products.delete(p);
        products.flush();
        urls.forEach(files::delete);
    }

    // =====================================================================
    // Ảnh sản phẩm
    // =====================================================================

    @Transactional
    public ProductAdminDetail addImage(Long id, MultipartFile file, String alt, AuthUser admin) {
        Product p = find(id);
        if (p.getImages().size() >= MAX_IMAGES) {
            throw ApiException.conflict("MAX_IMAGES", "Tối đa " + MAX_IMAGES + " ảnh cho mỗi sản phẩm.");
        }
        ProductImage img = new ProductImage();
        img.setProduct(p);
        img.setUrl(files.saveImage(file));
        img.setAlt(Texts.blankToNull(alt) == null ? p.getName() : alt.trim());
        img.setSortOrder(p.getImages().size());   // ảnh đầu tiên có sortOrder 0 nên là ảnh đại diện
        p.getImages().add(img);
        touch(p, admin);
        products.flush();                        // có id ảnh để trả về
        return detail(p);
    }

    @Transactional
    public ProductAdminDetail deleteImage(Long id, Long imageId, AuthUser admin) {
        Product p = find(id);
        ProductImage img = p.getImages().stream().filter(i -> i.getId().equals(imageId)).findFirst()
                .orElseThrow(ApiException::notFound);
        if (p.getStatus() == CatalogStatus.ACTIVE && p.getImages().size() == 1) {
            throw ApiException.conflict("LAST_IMAGE", "Sản phẩm đang bán cần giữ ít nhất một hình ảnh.");
        }
        p.getImages().remove(img);               // orphanRemoval xóa dòng khi commit
        reindex(p);
        touch(p, admin);
        products.flush();
        files.delete(img.getUrl());
        return detail(p);
    }

    @Transactional
    public ProductAdminDetail setPrimaryImage(Long id, Long imageId, AuthUser admin) {
        Product p = find(id);
        ProductImage img = p.getImages().stream().filter(i -> i.getId().equals(imageId)).findFirst()
                .orElseThrow(ApiException::notFound);
        p.getImages().remove(img);
        p.getImages().add(0, img);
        reindex(p);
        touch(p, admin);
        return detail(p);
    }

    // =====================================================================
    // Phiên bản
    // =====================================================================

    @Transactional
    public ProductAdminDetail addVariant(Long productId, VariantCreateRequest r, AuthUser admin) {
        Product p = find(productId);
        String normalizedSku = checkVariant(r.sku(), r.price(), r.promoPrice(), null);
        ProductVariant v = newVariant(p, r, normalizedSku, admin);
        applyVariantAttributes(v, r.attributeValueIds(), r.configurationValueId(), r.colorValueId());
        products.flush();
        v.refreshAttributeCombinationKey();
        checkCombo(p, v, null);
        ensureActiveColorHasImage(p, v);
        p.getVariants().add(v);
        products.flush();                        // có id trước khi ghi lịch sử tồn kho
        inventory.recordInit(v, Actor.of(admin));
        sync.refresh(p);
        touch(p, admin);
        return detail(p);
    }

    /** Không sửa tồn kho ở đây: tồn kho chỉ đổi qua điều chỉnh/kiểm kê để luôn có lịch sử. */
    @Transactional
    public ProductAdminDetail updateVariant(Long id, VariantUpdateRequest r, AuthUser admin) {
        ProductVariant v = findVariant(id);
        String normalizedSku = checkVariant(r.sku(), r.price(), r.promoPrice(), id);
        v.setSku(normalizedSku);
        if (r.attributeValueIds() == null) {
            v.setName(effectiveConfiguration(r.name()));
            v.setColorName(Texts.blankToNull(r.colorName()));
            v.setColorHex(Texts.blankToNull(r.colorHex()));
        }
        applyVariantAttributes(v, r.attributeValueIds(), r.configurationValueId(), r.colorValueId());
        if (v.getAttributeValues().stream().anyMatch(value -> value.getId() == null)) products.flush();
        v.refreshAttributeCombinationKey();
        checkCombo(v.getProduct(), v, id);
        ensureActiveColorHasImage(v.getProduct(), v);
        v.setPrice(r.price());
        v.setPromoPrice(r.promoPrice() == null || r.promoPrice() == 0 ? null : r.promoPrice());
        if (r.lowStockThreshold() != null) v.setLowStockThreshold(r.lowStockThreshold());
        v.setUpdatedByName(admin.fullName());
        sync.refresh(v.getProduct());
        touch(v.getProduct(), admin);
        return detail(v.getProduct());
    }

    @Transactional
    public ProductAdminDetail bulkAddVariants(Long productId, BulkVariantRequest request, AuthUser admin) {
        Product product = find(productId);
        Set<String> skus = new HashSet<>();
        Set<String> combinations = new HashSet<>();
        List<VariantBulkItemRequest> items = request.variants();
        List<String> normalizedSkus = new ArrayList<>(items.size());
        for (VariantBulkItemRequest item : items) {
            String normalizedSku = checkVariant(item.sku(), item.price(), item.promoPrice(), null);
            if (!skus.add(normalizedSku)) throw ApiException.invalid("sku", "SKU bị lặp trong danh sách phiên bản.");
            normalizedSkus.add(normalizedSku);
            List<ProductAttributeValue> values = attributes.findValues(product, item.attributeValueIds());
            String key = combinationKey(values);
            if (!combinations.add(key) || product.getVariants().stream()
                    .anyMatch(existing -> existing.getAttributeCombinationKey().equals(key))) {
                throw ApiException.invalid("attributeValueIds", "Tổ hợp thuộc tính đã tồn tại.");
            }
        }

        List<ProductVariant> created = new ArrayList<>();
        for (int i = 0; i < items.size(); i++) {
            VariantBulkItemRequest item = items.get(i);
            ProductVariant variant = new ProductVariant();
            variant.setProduct(product);
            variant.setSku(normalizedSkus.get(i));
            variant.setName(effectiveConfiguration(null));
            variant.setPrice(item.price());
            variant.setPromoPrice(item.promoPrice() == null || item.promoPrice() == 0 ? null : item.promoPrice());
            variant.setStock(item.stock());
            variant.setLowStockThreshold(item.lowStockThreshold());
            variant.setStatus(CatalogStatus.ACTIVE);
            variant.setUpdatedByName(admin.fullName());
            attributes.assignValues(variant, attributes.findValues(product, item.attributeValueIds()));
            variant.refreshAttributeCombinationKey();
            ensureActiveColorHasImage(product, variant);
            product.getVariants().add(variant);
            created.add(variant);
        }
        variants.flush();
        created.forEach(variant -> inventory.recordInit(variant, Actor.of(admin)));
        sync.refresh(product);
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail createAttribute(Long productId, ProductAttributeRequest request, AuthUser admin) {
        Product product = find(productId);
        attributes.createAttribute(product, request.code(), request.name(), request.sortOrder(), request.displayType());
        touch(product, admin);
        products.flush();
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail updateAttribute(Long productId, String code, ProductAttributeRequest request,
                                              AuthUser admin) {
        Product product = find(productId);
        ProductAttribute attribute = attributes.getAttribute(product, code);
        attributes.updateAttribute(attribute, request.code(), request.name(), request.sortOrder(), request.displayType());
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail deleteAttribute(Long productId, String code, AuthUser admin) {
        Product product = find(productId);
        attributes.deleteAttribute(attributes.getAttribute(product, code));
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail reorderAttributes(Long productId, ProductAttributeOrderRequest request, AuthUser admin) {
        Product product = find(productId);
        attributes.reorderAttributes(product, request.attributeIds());
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail addAttributeValue(Long productId, String code, AttributeValueRequest request, AuthUser admin) {
        Product product = find(productId);
        attributes.addValue(product, code, request.value(), request.colorHex(), request.sortOrder(), request.active());
        touch(product, admin);
        products.flush();
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail updateAttributeValue(Long productId, String code, Long valueId,
                                                    AttributeValueRequest request, AuthUser admin) {
        Product product = find(productId);
        ProductAttributeValue value = attributes.findValue(product, valueId, code);
        if (value == null) throw ApiException.notFound();
        attributes.updateValue(value, request.value(), request.colorHex(), request.sortOrder(), request.active());
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail deleteAttributeValue(Long productId, String code, Long valueId, AuthUser admin) {
        Product product = find(productId);
        ProductAttribute attribute = attributes.getAttribute(product, code);
        ProductAttributeValue value = attributes.findValue(product, valueId, code);
        if (value == null) throw ApiException.notFound();
        attributes.deleteValue(attribute, value);
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail reorderAttributeValues(Long productId, String code,
                                                      AttributeValueOrderRequest request, AuthUser admin) {
        Product product = find(productId);
        ProductAttribute attribute = attributes.getAttribute(product, code);
        attributes.reorderValues(attribute, request.valueIds());
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail uploadAttributeValueImage(Long productId, Long valueId, MultipartFile file, AuthUser admin) {
        Product product = find(productId);
        ProductAttributeValue value = attributes.findValue(product, valueId, null);
        if (value == null) throw ApiException.notFound();
        attributes.addColorImage(value, file);
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail removeAttributeValueImage(Long productId, Long valueId, Long imageId, AuthUser admin) {
        Product product = find(productId);
        ProductAttributeValue value = attributes.findValue(product, valueId, null);
        if (value == null || !attributes.removeColorImage(value, imageId)) throw ApiException.notFound();
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail reorderAttributeValueImages(Long productId, Long valueId,
                                                           AttributeImageOrderRequest request, AuthUser admin) {
        Product product = find(productId);
        ProductAttributeValue value = attributes.findValue(product, valueId, null);
        if (value == null) throw ApiException.notFound();
        attributes.reorderColorImages(value, request.imageIds());
        touch(product, admin);
        return detail(product);
    }

    @Transactional
    public ProductAdminDetail setVariantStatus(Long id, CatalogStatus to, AuthUser admin) {
        ProductVariant v = findVariant(id);
        Product p = v.getProduct();
        if (v.getStatus() == to) return detail(p);
        if (!lifecycleAllowed(v.getStatus(), to)) {
            throw ApiException.conflict("INVALID_TRANSITION", "Không thể chuyển phiên bản sang trạng thái này.");
        }
        if (to == CatalogStatus.ACTIVE && v.getAttributeValues().stream().anyMatch(value -> !value.isActive())) {
            throw ApiException.conflict("INACTIVE_ATTRIBUTE_VALUE",
                    "Không thể bật SKU đang sử dụng giá trị thuộc tính đã ẩn.");
        }
        if (to != CatalogStatus.ACTIVE && v.getStatus() == CatalogStatus.ACTIVE && isLastActive(p, v)) {
            throw ApiException.conflict("LAST_ACTIVE_VARIANT",
                    "Đây là phiên bản đang bán cuối cùng của sản phẩm đang bán. Hãy ẩn sản phẩm trước.");
        }
        v.setStatus(to);
        v.setUpdatedByName(admin.fullName());
        sync.refresh(p);
        touch(p, admin);
        return detail(p);
    }

    @Transactional
    public ProductAdminDetail deleteVariant(Long id, AuthUser admin) {
        ProductVariant v = findVariant(id);
        Product p = v.getProduct();
        if (orderItems.existsByVariantId(id) || movements.existsByVariantIdAndTypeNot(id, MovementType.INIT)) {
            throw ApiException.conflict("VARIANT_IN_USE",
                    "Phiên bản đã có đơn hàng hoặc biến động tồn kho, chỉ có thể ẩn hoặc ngừng kinh doanh.");
        }
        if (p.getStatus() == CatalogStatus.ACTIVE && p.getVariants().size() <= 1) {
            throw ApiException.conflict("LAST_VARIANT", "Sản phẩm đang bán phải có ít nhất một phiên bản.");
        }
        if (v.getStatus() == CatalogStatus.ACTIVE && isLastActive(p, v)) {
            throw ApiException.conflict("LAST_ACTIVE_VARIANT", "Không thể xóa phiên bản đang bán cuối cùng của sản phẩm đang bán.");
        }
        movements.deleteByVariantId(id);
        carts.deleteByVariantIds(List.of(id));
        attributes.detach(v);
        p.getVariants().remove(v);
        variants.delete(v);
        variants.flush();
        sync.refresh(p);
        touch(p, admin);
        return detail(p);
    }

    @Transactional
    public ProductAdminDetail uploadVariantImage(Long id, MultipartFile file, AuthUser admin) {
        ProductVariant v = findVariant(id);
        String url = files.saveImage(file);
        files.delete(v.getImageOverrideUrl());
        v.setImageOverrideUrl(url);
        touch(v.getProduct(), admin);
        return detail(v.getProduct());
    }

    @Transactional
    public ProductAdminDetail removeVariantImage(Long id, AuthUser admin) {
        ProductVariant v = findVariant(id);
        files.delete(v.getImageOverrideUrl());
        v.setImageOverrideUrl(null);
        touch(v.getProduct(), admin);
        return detail(v.getProduct());
    }

    @Transactional
    public ProductAdminDetail uploadVariantColorImage(Long id, MultipartFile file, AuthUser admin) {
        ProductVariant variant = findVariant(id);
        ProductAttributeValue color = attributes.colorValue(variant);
        if (color == null) throw ApiException.invalid("colorName", "Hãy chọn màu để gắn ảnh theo màu.");
        attributes.addColorImage(color, file);
        touch(variant.getProduct(), admin);
        return detail(variant.getProduct());
    }

    @Transactional
    public ProductAdminDetail removeVariantColorImage(Long id, Long imageId, AuthUser admin) {
        ProductVariant variant = findVariant(id);
        ProductAttributeValue color = attributes.colorValue(variant);
        if (color == null || !attributes.removeColorImage(color, imageId)) throw ApiException.notFound();
        touch(variant.getProduct(), admin);
        return detail(variant.getProduct());
    }

    // =====================================================================
    // Helpers
    // =====================================================================

    private static boolean lifecycleAllowed(CatalogStatus from, CatalogStatus to) {
        return switch (from) {
            case HIDDEN -> to == CatalogStatus.ACTIVE || to == CatalogStatus.DISCONTINUED;
            case ACTIVE -> to == CatalogStatus.HIDDEN || to == CatalogStatus.DISCONTINUED;
            case DISCONTINUED -> to == CatalogStatus.HIDDEN;
        };
    }

    private static boolean isLastActive(Product p, ProductVariant v) {
        return p.getStatus() == CatalogStatus.ACTIVE && p.getVariants().stream()
                .filter(x -> x.getStatus() == CatalogStatus.ACTIVE).count() == 1;
    }

    /** Chuẩn hóa mã SKU (trim + viết hoa) và chặn ký tự có dấu / khoảng trắng theo chuẩn ^[A-Z0-9-]{3,50}$. */
    public static String normalizeAndValidateSku(String rawSku) {
        if (rawSku == null || rawSku.isBlank()) {
            throw ApiException.invalid("sku", "Vui lòng nhập mã SKU.");
        }
        String normalized = rawSku.trim().toUpperCase(Locale.ROOT);
        if (!SKU_PATTERN.matcher(normalized).matches()) {
            throw ApiException.invalid("sku",
                    "Mã SKU chỉ gồm chữ in hoa không dấu, chữ số và dấu gạch ngang (3–50 ký tự, không khoảng trắng).");
        }
        return normalized;
    }

    private String checkVariant(String sku, Long price, Long promo, Long selfId) {
        String normalizedSku = normalizeAndValidateSku(sku);
        if (variants.existsBySkuIgnoreCaseAndIdNot(normalizedSku, selfId == null ? -1L : selfId)) {
            throw ApiException.invalid("sku", "SKU đã tồn tại.");
        }
        if (price == null || price <= 0) {
            throw ApiException.invalid("price", "Giá niêm yết phải lớn hơn 0.");
        }
        if (promo != null && promo < 0) {
            throw ApiException.invalid("promoPrice", "Giá khuyến mãi không được âm.");
        }
        if (promo != null && promo > 0 && promo >= price) {
            throw ApiException.invalid("promoPrice",
                    "Giá niêm yết phải lớn hơn giá khuyến mãi (giá khuyến mãi phải nhỏ hơn giá niêm yết).");
        }
        return normalizedSku;
    }

    private void checkCombo(Product product, ProductVariant candidate, Long selfId) {
        String key = candidate.getAttributeCombinationKey();
        boolean duplicate = product.getVariants().stream()
                .anyMatch(existing -> !java.util.Objects.equals(existing.getId(), selfId)
                        && key.equals(existing.getAttributeCombinationKey()));
        if (duplicate) {
            throw ApiException.invalid("attributeValueIds", "Tổ hợp thuộc tính đã tồn tại trong sản phẩm này.");
        }
    }

    private static String combinationKey(List<ProductAttributeValue> values) {
        ProductVariant variant = new ProductVariant();
        variant.getAttributeValues().addAll(values);
        String key = variant.calculateAttributeCombinationKey();
        if (key == null) throw ApiException.invalid("attributeValueIds", "Giá trị thuộc tính chưa hợp lệ.");
        return key;
    }

    private static String effectiveConfiguration(String name) {
        return Texts.blankToNull(name) == null ? "Mặc định" : name.trim();
    }

    private ProductVariant newVariant(Product p, VariantCreateRequest r, String normalizedSku, AuthUser admin) {
        ProductVariant v = new ProductVariant();
        v.setProduct(p);
        v.setSku(normalizedSku);
        v.setName(effectiveConfiguration(r.name()));
        v.setColorName(Texts.blankToNull(r.colorName()));
        v.setColorHex(Texts.blankToNull(r.colorHex()));
        v.setPrice(r.price());
        v.setPromoPrice(r.promoPrice() == null || r.promoPrice() == 0 ? null : r.promoPrice());
        v.setStock(r.stock() == null ? 0 : r.stock());
        v.setLowStockThreshold(r.lowStockThreshold());
        v.setStatus(CatalogStatus.ACTIVE);
        v.setUpdatedByName(admin.fullName());
        return v;
    }

    private void applyVariantAttributes(ProductVariant variant, List<Long> attributeValueIds,
                                        Long configurationValueId, Long colorValueId) {
        Product product = variant.getProduct();
        if (attributeValueIds != null) {
            attributes.assignValues(variant, attributes.findValues(product, attributeValueIds));
            return;
        }
        ProductAttributeValue configuration = configurationValueId != null
                ? attributes.findValue(product, configurationValueId, ProductAttributeService.CONFIGURATION)
                : findDeclaredValue(product, ProductAttributeService.CONFIGURATION, variant.getName());
        ProductAttributeValue color = colorValueId != null
                ? attributes.findValue(product, colorValueId, ProductAttributeService.COLOR)
                : findDeclaredValue(product, ProductAttributeService.COLOR, variant.getColorName());
        if ((configuration != null && !configuration.isActive()) || (color != null && !color.isActive())) {
            throw ApiException.invalid("attributeValueIds", "Không thể chọn giá trị thuộc tính đang bị ẩn.");
        }
        if (configuration != null) variant.setName(configuration.getValue());
        else variant.setName(effectiveConfiguration(variant.getName()));
        if (color != null) {
            variant.setColorName(color.getValue());
            variant.setColorHex(color.getColorHex());
        }
        attributes.synchronize(variant);
        ensureAttributeValuesActive(variant);
    }

    private static void ensureAttributeValuesActive(ProductVariant variant) {
        if (variant.getAttributeValues().stream().anyMatch(value -> !value.isActive())) {
            throw ApiException.invalid("attributeValueIds", "Không thể chọn giá trị thuộc tính đang bị ẩn.");
        }
    }

    private ProductAttributeValue findDeclaredValue(Product product, String code, String rawValue) {
        String normalized = Texts.blankToNull(rawValue);
        if (normalized == null || (ProductAttributeService.CONFIGURATION.equals(code)
                && normalized.equalsIgnoreCase("Mặc định"))) return null;
        ProductAttribute attribute = product.getAttributes().stream()
                .filter(candidate -> candidate.getCode().equals(code))
                .findFirst()
                .orElse(null);
        if (attribute == null || attribute.getValues().isEmpty()) return null;
        return attribute.getValues().stream()
                .filter(value -> value.getValue().equalsIgnoreCase(normalized))
                .findFirst()
                .orElseThrow(() -> ApiException.invalid("attributeValueId",
                        "Hãy chọn giá trị đã khai báo trong thuộc tính sản phẩm."));
    }

    private void ensureActiveColorHasImage(Product product, ProductVariant variant) {
        ProductAttributeValue color = attributes.colorValue(variant);
        if (product.getStatus() == CatalogStatus.ACTIVE
                && product.getImages().isEmpty()
                && variant.getImageOverrideUrl() == null
                && color != null
                && color.getImages().isEmpty()) {
            throw ApiException.conflict("COLOR_IMAGE_REQUIRED", "Mỗi màu đang bán cần ít nhất một ảnh.");
        }
    }

    private void replaceSpecs(Product p, List<SpecDto> specs) {
        if (specs == null) return;   // không gửi specs thì giữ nguyên
        p.getSpecs().clear();
        int i = 0;
        for (SpecDto s : specs) {
            if (s.name() == null || s.name().isBlank() || s.value() == null || s.value().isBlank()) continue;
            ProductSpec ps = new ProductSpec();
            ps.setProduct(p);
            ps.setSpecName(s.name().trim());
            ps.setSpecValue(s.value().trim());
            ps.setSortOrder(i++);
            p.getSpecs().add(ps);
        }
    }

    private void reindex(Product p) {
        for (int i = 0; i < p.getImages().size(); i++) p.getImages().get(i).setSortOrder(i);
    }

    private void touch(Product p, AuthUser admin) {
        p.setUpdatedAt(Instant.now());
        p.setUpdatedByName(admin.fullName());
    }

    private String uniqueSlug(String name, Long selfId) {
        long self = selfId == null ? -1L : selfId;
        String base = Texts.slugify(name);
        String c = base;
        for (int i = 2; products.existsBySlugAndIdNot(c, self); i++) c = base + "-" + i;
        return c;
    }

    private Product find(Long id) {
        return products.findById(id).orElseThrow(ApiException::notFound);
    }

    private ProductVariant findVariant(Long id) {
        return variants.findById(id).orElseThrow(ApiException::notFound);
    }

    private static CatalogStatus parseStatus(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return CatalogStatus.valueOf(s.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Trạng thái không hợp lệ.");
        }
    }

    private String stockState(Product p) {
        List<ProductVariant> active = p.getVariants().stream().filter(v -> v.getStatus() == CatalogStatus.ACTIVE).toList();
        if (active.isEmpty()) return "INACTIVE";
        if (active.stream().allMatch(v -> v.getStock() == 0)) return "OUT";
        return active.stream().anyMatch(v -> v.getStock() > 0 && v.getStock() <= inventory.effectiveThreshold(v)) ? "LOW" : "OK";
    }

    private ProductAdminItem toItem(Product p) {
        Category c = p.getCategory();
        String catName = c.getParent() == null ? c.getName() : c.getParent().getName() + " › " + c.getName();
        return new ProductAdminItem(p.getId(), p.getSlug(), p.getName(),
                p.getImages().isEmpty() ? null : p.getImages().get(0).getUrl(), c.getId(), catName,
                p.getBrand().getId(), p.getBrand().getName(), p.getStatus(), p.getVariants().size(),
                p.getVariants().stream().mapToInt(ProductVariant::getStock).sum(), p.getMinPrice(), stockState(p),
                p.isPinnedInMenu(), p.getUpdatedByName(), p.getUpdatedAt());
    }

    private ProductAdminDetail detail(Product p) {
        List<VariantAdmin> vs = p.getVariants().stream()
                .map(v -> mapper.toAdmin(v).withState(inventory.effectiveThreshold(v), inventory.state(v))).toList();
        return new ProductAdminDetail(p.getId(), p.getSlug(), p.getName(), p.getDescription(), p.getCategory().getId(),
                p.getBrand().getId(), p.getStatus(), p.getSortOrder(), p.isPinnedInMenu(),
                p.getImages().stream().map(mapper::toImageAdmin).toList(),
                p.getSpecs().stream().map(mapper::toSpec).toList(), vs, p.getUpdatedByName(), p.getUpdatedAt(), p.getCreatedAt(),
                attributes.allToDtos(p));
    }
}
