package vn.novatek.service;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.dto.HomeProductGroupDto.AdminGroup;
import vn.novatek.dto.HomeProductGroupDto.ProductOption;
import vn.novatek.dto.HomeProductGroupDto.PublicGroup;
import vn.novatek.dto.HomeProductGroupDto.SaveRequest;
import vn.novatek.entity.HomeLayoutModule;
import vn.novatek.entity.HomeLayoutPlacement;
import vn.novatek.entity.HomeProductGroup;
import vn.novatek.entity.HomeProductGroupItem;
import vn.novatek.entity.Product;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.repository.CategoryRepository;
import vn.novatek.repository.HomeLayoutPlacementRepository;
import vn.novatek.repository.HomeProductGroupItemRepository;
import vn.novatek.repository.HomeProductGroupRepository;
import vn.novatek.repository.HomeLayoutModuleRepository;
import vn.novatek.repository.ProductRepository;

@Service
public class HomeProductGroupService {
    private static final String DEFAULT_LAYOUT = "HOME";

    private final HomeProductGroupRepository groups;
    private final HomeProductGroupItemRepository groupItems;
    private final ProductRepository products;
    private final CategoryRepository categories;
    private final HomeLayoutModuleRepository layoutModules;
    private final HomeLayoutPlacementRepository placements;
    private final CatalogService catalog;

    @Autowired
    public HomeProductGroupService(HomeProductGroupRepository groups,
                                   HomeProductGroupItemRepository groupItems,
                                   ProductRepository products,
                                   CategoryRepository categories,
                                   HomeLayoutModuleRepository layoutModules,
                                   HomeLayoutPlacementRepository placements,
                                   CatalogService catalog) {
        this.groups = groups;
        this.groupItems = groupItems;
        this.products = products;
        this.categories = categories;
        this.layoutModules = layoutModules;
        this.placements = placements;
        this.catalog = catalog;
    }

    public HomeProductGroupService(HomeProductGroupRepository groups,
                                   HomeProductGroupItemRepository groupItems,
                                   ProductRepository products,
                                   CategoryRepository categories,
                                   HomeLayoutModuleRepository layoutModules,
                                   CatalogService catalog) {
        this(groups, groupItems, products, categories, layoutModules, null, catalog);
    }

    @Transactional(readOnly = true)
    public List<AdminGroup> adminGroups() {
        return groups.findAllByOrderByZoneAscSortOrderAscIdAsc().stream().map(this::toAdminGroup).toList();
    }

    @Transactional(readOnly = true)
    public List<PublicGroup> publicGroups() {
        return groups.findByActiveTrueOrderByZoneAscSortOrderAscIdAsc().stream()
                .filter(group -> group.getSource() == HomeProductGroup.Source.MANUAL)
                .filter(group -> group.getCategory() == null
                        || (group.getCategory().getStatus() == CatalogStatus.ACTIVE
                        && (group.getCategory().getParent() == null
                        || group.getCategory().getParent().getStatus() == CatalogStatus.ACTIVE)))
                .map(group -> {
                    List<Long> productIds = groupItems.findByGroupIdOrderBySortOrderAscIdAsc(group.getId()).stream()
                            .map(item -> item.getProduct().getId()).toList();
                    Long categoryId = group.getCategory() == null ? null : group.getCategory().getId();
                    return new PublicGroup(group.getId(), group.getTitle(), categoryId,
                            catalog.visibleProductCards(productIds));
                })
                .filter(group -> !group.products().isEmpty())
                .toList();
    }

    @Transactional
    public AdminGroup create(SaveRequest request) {
        HomeProductGroup group = new HomeProductGroup();
        group.setZone(HomeLayoutModule.Zone.CONTENT_BOTTOM);
        int lastModuleOrder = layoutModules.findAll().stream()
                .filter(item -> item.getZone() == group.getZone())
                .mapToInt(vn.novatek.entity.HomeLayoutModule::getSortOrder).max().orElse(-1);
        int lastGroupOrder = groups.findAllByOrderByZoneAscSortOrderAscIdAsc().stream()
                .filter(item -> item.getZone() == group.getZone())
                .mapToInt(HomeProductGroup::getSortOrder).max().orElse(-1);
        group.setSortOrder(Math.max(lastModuleOrder, lastGroupOrder) + 1);
        group.setActive(true);
        group.setTitle(request.title().trim());
        updateSource(group, request);
        HomeProductGroup saved = groups.save(group);
        syncLayoutPlacement(saved);
        return toAdminGroup(saved);
    }

    @Transactional
    public AdminGroup update(Long id, SaveRequest request) {
        HomeProductGroup group = find(id);
        group.setTitle(request.title().trim());
        updateSource(group, request);
        HomeProductGroup saved = groups.save(group);
        syncLayoutPlacement(saved);
        return toAdminGroup(saved);
    }

    @Transactional
    public void delete(Long id) {
        HomeProductGroup group = find(id);
        if (placements != null) {
            placements.deleteByModuleKey("PRODUCT_GROUP_" + group.getId());
        }
        groups.delete(group);
    }

    /** Tự động gắn nhóm sản phẩm vào bố cục trang chủ (home_layout_placements) để hiển thị ngay sau khi lưu. */
    private void syncLayoutPlacement(HomeProductGroup saved) {
        if (placements == null) return;
        List<HomeLayoutPlacement> rows = placements.findByLayoutKeyOrderByZoneAscSortOrderAscIdAsc(DEFAULT_LAYOUT);
        if (rows.isEmpty()) return;
        String groupKey = "PRODUCT_GROUP_" + saved.getId();
        if (saved.getCategory() == null) {
            boolean exists = rows.stream().anyMatch(p -> groupKey.equals(p.getModuleKey()));
            if (!exists) {
                int maxOrder = rows.stream().mapToInt(HomeLayoutPlacement::getSortOrder).max().orElse(-1);
                HomeLayoutPlacement placement = new HomeLayoutPlacement();
                placement.setLayoutKey(DEFAULT_LAYOUT);
                placement.setModuleKey(groupKey);
                placement.setZone(HomeLayoutModule.Zone.CONTENT_TOP);
                placement.setSortOrder(maxOrder + 1);
                placement.setActive(true);
                placements.save(placement);
            }
        } else {
            // Nhóm gắn khung danh mục: bỏ placement riêng nếu trước đó từng là nhóm độc lập và đảm bảo CATEGORY_PRODUCTS được bật
            placements.deleteByModuleKey(groupKey);
            HomeLayoutPlacement catSlot = rows.stream()
                    .filter(p -> "CATEGORY_PRODUCTS".equals(p.getModuleKey()))
                    .findFirst()
                    .orElse(null);
            if (catSlot == null) {
                int maxOrder = rows.stream().mapToInt(HomeLayoutPlacement::getSortOrder).max().orElse(-1);
                HomeLayoutPlacement placement = new HomeLayoutPlacement();
                placement.setLayoutKey(DEFAULT_LAYOUT);
                placement.setModuleKey("CATEGORY_PRODUCTS");
                placement.setZone(HomeLayoutModule.Zone.CONTENT_TOP);
                placement.setSortOrder(maxOrder + 1);
                placement.setActive(true);
                placements.save(placement);
            } else if (!catSlot.isActive()) {
                catSlot.setActive(true);
                placements.save(catSlot);
            }
        }
    }

    @Transactional(readOnly = true)
    public HomeProductGroup find(Long id) {
        return groups.findById(id).orElseThrow(ApiException::notFound);
    }

    private void saveProducts(HomeProductGroup group, List<Long> productIds) {
        if (new HashSet<>(productIds).size() != productIds.size()) {
            throw ApiException.badRequest("Không thể thêm một sản phẩm nhiều lần vào cùng nhóm.");
        }
        Map<Long, Product> byId = new HashMap<>();
        products.findAllById(productIds).forEach(product -> byId.put(product.getId(), product));
        if (byId.size() != productIds.size()) {
            throw ApiException.badRequest("Một hoặc nhiều sản phẩm không còn tồn tại.");
        }
        if (byId.values().stream().anyMatch(product -> product.getStatus() != CatalogStatus.ACTIVE)) {
            throw ApiException.badRequest("Chỉ có thể thêm sản phẩm đang bán vào nhóm trang chủ.");
        }
        Map<Long, HomeProductGroupItem> existingItems = new HashMap<>();
        group.getItems().forEach(item -> existingItems.put(item.getProduct().getId(), item));
        group.getItems().removeIf(item -> !byId.containsKey(item.getProduct().getId()));
        for (int i = 0; i < productIds.size(); i++) {
            Long productId = productIds.get(i);
            HomeProductGroupItem item = existingItems.get(productId);
            if (item == null) {
                item = new HomeProductGroupItem();
                item.setGroup(group);
                item.setProduct(byId.get(productId));
                group.getItems().add(item);
            }
            item.setSortOrder(i);
        }
    }

    private void updateSource(HomeProductGroup group, SaveRequest request) {
        if (request.source() != HomeProductGroup.Source.MANUAL) {
            throw ApiException.badRequest("Trang chủ chỉ hỗ trợ nhóm sản phẩm chọn thủ công.");
        }
        boolean convertingCategoryGroup = group.getSource() == HomeProductGroup.Source.CATEGORY
                && request.source() == HomeProductGroup.Source.MANUAL;
        group.setSource(request.source());

        var targetCategory = request.categoryId() == null
                ? null
                : categories.findById(request.categoryId())
                        .filter(item -> item.getStatus() == CatalogStatus.ACTIVE && item.getParent() == null)
                        .orElseThrow(() -> ApiException.badRequest("Khung phải là danh mục gốc đang hiển thị trên trang chủ."));
        if (targetCategory != null && request.productIds().isEmpty()) {
            throw ApiException.badRequest("Vui lòng chọn ít nhất một sản phẩm cho khung danh mục.");
        }
        if (targetCategory != null && groups.findAllByOrderByZoneAscSortOrderAscIdAsc().stream()
                .filter(existing -> !Objects.equals(existing.getId(), group.getId()))
                .anyMatch(existing -> existing.getSource() == HomeProductGroup.Source.MANUAL
                        && existing.getCategory() != null
                        && Objects.equals(existing.getCategory().getId(), targetCategory.getId()))) {
            throw ApiException.badRequest("Khung danh mục này đã có một nhóm chọn sản phẩm thủ công.");
        }
        group.setCategory(targetCategory);
        if (targetCategory != null || convertingCategoryGroup) group.setActive(true);
        saveProducts(group, request.productIds());
    }

    private AdminGroup toAdminGroup(HomeProductGroup group) {
        List<ProductOption> selectedProducts;
        if (group.getSource() == HomeProductGroup.Source.CATEGORY) {
            selectedProducts = group.getCategory() == null ? List.of()
                    : catalog.categoryProductCards(group.getCategory().getId(), 8).stream()
                    .map(product -> new ProductOption(product.id(), product.name(), group.getCategory().getName(),
                            product.thumbnailUrl(), product.minPrice()))
                    .toList();
        } else {
            selectedProducts = groupItems.findByGroupIdOrderBySortOrderAscIdAsc(group.getId()).stream()
                    .map(HomeProductGroupItem::getProduct)
                    .map(product -> new ProductOption(product.getId(), product.getName(), product.getCategory().getName(),
                            product.getImages().isEmpty() ? null : product.getImages().get(0).getUrl(), product.getMinPrice()))
                    .toList();
        }
        return new AdminGroup(group.getId(), group.getTitle(), group.getSource(),
                group.getCategory() == null ? null : group.getCategory().getId(),
                group.getCategory() == null ? null : group.getCategory().getName(), group.getZone(),
                group.getSortOrder(), group.isActive(), selectedProducts);
    }
}
