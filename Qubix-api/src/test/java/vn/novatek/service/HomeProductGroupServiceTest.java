package vn.novatek.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import vn.novatek.common.ApiException;
import vn.novatek.dto.HomeProductGroupDto.SaveRequest;
import vn.novatek.dto.CatalogDto.ProductListItem;
import vn.novatek.entity.Category;
import vn.novatek.entity.HomeProductGroup;
import vn.novatek.entity.HomeProductGroupItem;
import vn.novatek.entity.Product;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.repository.CategoryRepository;
import vn.novatek.repository.HomeLayoutModuleRepository;
import vn.novatek.repository.HomeProductGroupItemRepository;
import vn.novatek.repository.HomeProductGroupRepository;
import vn.novatek.repository.ProductRepository;

class HomeProductGroupServiceTest {

    @Test
    void rejectsAutomaticProductGroupSource() {
        HomeProductGroupRepository groups = mock(HomeProductGroupRepository.class);
        HomeProductGroupItemRepository groupItems = mock(HomeProductGroupItemRepository.class);
        ProductRepository products = mock(ProductRepository.class);
        CategoryRepository categories = mock(CategoryRepository.class);
        HomeLayoutModuleRepository layoutModules = mock(HomeLayoutModuleRepository.class);
        CatalogService catalog = mock(CatalogService.class);
        when(layoutModules.findAll()).thenReturn(List.of());
        when(groups.findAllByOrderByZoneAscSortOrderAscIdAsc()).thenReturn(List.of());

        HomeProductGroupService service = new HomeProductGroupService(
                groups, groupItems, products, categories, layoutModules, catalog);

        assertThatThrownBy(() -> service.create(new SaveRequest("Chuột bán chạy",
                HomeProductGroup.Source.CATEGORY, 7L, List.of())))
                .isInstanceOf(ApiException.class);

        verifyNoInteractions(categories, products, groupItems);
    }

    @Test
    void createsManualOverrideForHomepageCategoryFrame() {
        HomeProductGroupRepository groups = mock(HomeProductGroupRepository.class);
        HomeProductGroupItemRepository groupItems = mock(HomeProductGroupItemRepository.class);
        ProductRepository products = mock(ProductRepository.class);
        CategoryRepository categories = mock(CategoryRepository.class);
        HomeLayoutModuleRepository layoutModules = mock(HomeLayoutModuleRepository.class);
        CatalogService catalog = mock(CatalogService.class);
        Category category = new Category();
        category.setId(7L);
        category.setName("Chuột");
        category.setSlug("chuot");
        category.setStatus(CatalogStatus.ACTIVE);
        Product product = new Product();
        product.setId(21L);
        product.setName("Chuột không dây");
        product.setStatus(CatalogStatus.ACTIVE);
        product.setCategory(category);
        HomeProductGroupItem selectedItem = new HomeProductGroupItem();
        selectedItem.setProduct(product);
        selectedItem.setSortOrder(0);
        when(categories.findById(7L)).thenReturn(Optional.of(category));
        when(layoutModules.findAll()).thenReturn(List.of());
        when(groups.findAllByOrderByZoneAscSortOrderAscIdAsc()).thenReturn(List.of());
        when(products.findAllById(List.of(21L))).thenReturn(List.of(product));
        when(groups.save(org.mockito.ArgumentMatchers.any(HomeProductGroup.class)))
                .thenAnswer(invocation -> {
                    HomeProductGroup group = invocation.getArgument(0);
                    group.setId(12L);
                    return group;
                });
        when(groupItems.findByGroupIdOrderBySortOrderAscIdAsc(12L)).thenReturn(List.of(selectedItem));

        HomeProductGroupService service = new HomeProductGroupService(
                groups, groupItems, products, categories, layoutModules, catalog);

        var saved = service.create(new SaveRequest("Chuột",
                HomeProductGroup.Source.MANUAL, 7L, List.of(21L)));

        assertThat(saved.source()).isEqualTo(HomeProductGroup.Source.MANUAL);
        assertThat(saved.categoryId()).isEqualTo(7L);
        assertThat(saved.categoryName()).isEqualTo("Chuột");
        assertThat(saved.products()).extracting(productOption -> productOption.id()).containsExactly(21L);
    }

    @Test
    void exposesManualCategoryIdForHomepageFrameOverride() {
        HomeProductGroupRepository groups = mock(HomeProductGroupRepository.class);
        HomeProductGroupItemRepository groupItems = mock(HomeProductGroupItemRepository.class);
        ProductRepository products = mock(ProductRepository.class);
        CategoryRepository categories = mock(CategoryRepository.class);
        HomeLayoutModuleRepository layoutModules = mock(HomeLayoutModuleRepository.class);
        CatalogService catalog = mock(CatalogService.class);
        Category category = new Category();
        category.setId(7L);
        Product product = new Product();
        product.setId(21L);
        HomeProductGroupItem item = new HomeProductGroupItem();
        item.setProduct(product);
        HomeProductGroup group = new HomeProductGroup();
        group.setId(12L);
        group.setTitle("Chuột");
        group.setSource(HomeProductGroup.Source.MANUAL);
        group.setCategory(category);
        HomeProductGroup automaticGroup = new HomeProductGroup();
        automaticGroup.setId(13L);
        automaticGroup.setTitle("Tự động");
        automaticGroup.setSource(HomeProductGroup.Source.CATEGORY);
        automaticGroup.setCategory(category);
        ProductListItem card = new ProductListItem(21L, "mouse", "Chuột", "Novatek", "novatek",
                "chuot", null, null, 100000L, null, true, 0, Instant.now(), List.of());
        when(groups.findByActiveTrueOrderByZoneAscSortOrderAscIdAsc()).thenReturn(List.of(group, automaticGroup));
        when(groupItems.findByGroupIdOrderBySortOrderAscIdAsc(12L)).thenReturn(List.of(item));
        when(catalog.visibleProductCards(List.of(21L))).thenReturn(List.of(card));

        HomeProductGroupService service = new HomeProductGroupService(
                groups, groupItems, products, categories, layoutModules, catalog);

        var result = service.publicGroups();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).categoryId()).isEqualTo(7L);
        assertThat(result.get(0).products()).containsExactly(card);
    }
}
