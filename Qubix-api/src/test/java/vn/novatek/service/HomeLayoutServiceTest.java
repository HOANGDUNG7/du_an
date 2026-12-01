package vn.novatek.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.novatek.common.ApiException;
import vn.novatek.dto.HomeLayoutDto.ModuleRequest;
import vn.novatek.dto.HomeLayoutDto.UpdateRequest;
import vn.novatek.entity.Category;
import vn.novatek.entity.HomeLayoutModule.ModuleKey;
import vn.novatek.entity.HomeLayoutModule.Zone;
import vn.novatek.entity.HomeLayoutPlacement;
import vn.novatek.entity.HomeModuleInstance;
import vn.novatek.entity.HomeProductGroup;
import vn.novatek.repository.HomeLayoutModuleRepository;
import vn.novatek.repository.HomeLayoutPlacementRepository;
import vn.novatek.repository.HomeModuleInstanceRepository;
import vn.novatek.repository.HomeProductGroupRepository;

class HomeLayoutServiceTest {

    @Test
    void tuChoiThuTuTrungTrongCungVung() {
        HomeLayoutService service = new HomeLayoutService(
                mock(HomeLayoutModuleRepository.class),
                mock(HomeProductGroupRepository.class),
                mock(HomeModuleInstanceRepository.class),
                mock(HomeLayoutPlacementRepository.class)
        );
        UpdateRequest request = new UpdateRequest(List.of(
                new ModuleRequest(ModuleKey.HERO_BANNERS.name(), Zone.CONTENT_TOP, 0, true),
                new ModuleRequest(ModuleKey.BENEFITS.name(), Zone.CONTENT_TOP, 0, true)
        ));

        assertThatThrownBy(() -> service.update(request)).isInstanceOf(ApiException.class);
    }

    @Test
    void tuChoiModuleKhongTonTaiHoacTrungLap() {
        HomeProductGroupRepository groupRepo = mock(HomeProductGroupRepository.class);
        HomeModuleInstanceRepository instanceRepo = mock(HomeModuleInstanceRepository.class);
        when(groupRepo.findAll()).thenReturn(List.of());
        when(instanceRepo.findAll()).thenReturn(List.of());

        HomeLayoutService service = new HomeLayoutService(
                mock(HomeLayoutModuleRepository.class),
                groupRepo,
                instanceRepo,
                mock(HomeLayoutPlacementRepository.class)
        );

        assertThatThrownBy(() -> service.update(new UpdateRequest(List.of(
                new ModuleRequest("MODULE_999", Zone.CONTENT_TOP, 0, true)
        )))).isInstanceOf(ApiException.class);

        assertThatThrownBy(() -> service.update(new UpdateRequest(List.of(
                new ModuleRequest(ModuleKey.HERO_BANNERS.name(), Zone.CONTENT_TOP, 0, true),
                new ModuleRequest(ModuleKey.HERO_BANNERS.name(), Zone.CONTENT_BOTTOM, 0, true)
        )))).isInstanceOf(ApiException.class);
    }

    @Test
    void capNhatViTriModuleTuyChinhVaNhomSanPham() {
        HomeLayoutModuleRepository legacyRepo = mock(HomeLayoutModuleRepository.class);
        HomeProductGroupRepository groupRepo = mock(HomeProductGroupRepository.class);
        HomeModuleInstanceRepository instanceRepo = mock(HomeModuleInstanceRepository.class);
        HomeLayoutPlacementRepository placementRepo = mock(HomeLayoutPlacementRepository.class);

        HomeProductGroup group = new HomeProductGroup();
        group.setId(9L);
        group.setTitle("Bàn phím");
        group.setSource(HomeProductGroup.Source.MANUAL);
        group.setZone(Zone.CONTENT_BOTTOM);
        when(groupRepo.findAll()).thenReturn(List.of(group));

        HomeModuleInstance customBanner = new HomeModuleInstance();
        customBanner.setId(10L);
        customBanner.setType(HomeModuleInstance.ModuleType.PROMO_BANNER);
        customBanner.setName("Banner Sale Giữa Trang");
        customBanner.setActive(true);
        when(instanceRepo.findAll()).thenReturn(List.of(customBanner));

        List<HomeLayoutPlacement> stored = new ArrayList<>();
        when(placementRepo.saveAll(anyList())).thenAnswer(inv -> {
            stored.clear();
            stored.addAll(inv.getArgument(0));
            return stored;
        });
        when(placementRepo.findByLayoutKeyOrderByZoneAscSortOrderAscIdAsc("HOME")).thenAnswer(inv -> stored);

        HomeLayoutService service = new HomeLayoutService(legacyRepo, groupRepo, instanceRepo, placementRepo);
        var saved = service.update(new UpdateRequest(List.of(
                new ModuleRequest(ModuleKey.HERO_BANNERS.name(), Zone.CONTENT_TOP, 0, true),
                new ModuleRequest("MODULE_10", Zone.CONTENT_TOP, 1, true),
                new ModuleRequest("PRODUCT_GROUP_9", Zone.CONTENT_BOTTOM, 0, true)
        )));

        assertThat(saved).hasSize(3);
        assertThat(saved).anySatisfy(m -> {
            assertThat(m.key()).isEqualTo("MODULE_10");
            assertThat(m.title()).isEqualTo("Banner Sale Giữa Trang");
            assertThat(m.zone()).isEqualTo(Zone.CONTENT_TOP);
            assertThat(m.sortOrder()).isEqualTo(1);
        });
        assertThat(saved).anySatisfy(m -> {
            assertThat(m.key()).isEqualTo("PRODUCT_GROUP_9");
            assertThat(m.title()).isEqualTo("Bàn phím");
            assertThat(m.zone()).isEqualTo(Zone.CONTENT_BOTTOM);
        });
    }

    @Test
    void excludesManualCategoryFrameOverridesFromStandaloneLayoutModules() {
        HomeLayoutModuleRepository legacyRepo = mock(HomeLayoutModuleRepository.class);
        HomeProductGroupRepository groupRepo = mock(HomeProductGroupRepository.class);
        HomeModuleInstanceRepository instanceRepo = mock(HomeModuleInstanceRepository.class);
        HomeLayoutPlacementRepository placementRepo = mock(HomeLayoutPlacementRepository.class);

        Category category = new Category();
        category.setId(4L);
        category.setName("Laptop");
        HomeProductGroup override = new HomeProductGroup();
        override.setId(19L);
        override.setTitle("Laptop");
        override.setSource(HomeProductGroup.Source.MANUAL);
        override.setCategory(category);
        HomeProductGroup automatic = new HomeProductGroup();
        automatic.setId(20L);
        automatic.setTitle("Laptop tự động");
        automatic.setSource(HomeProductGroup.Source.CATEGORY);
        automatic.setCategory(category);

        when(groupRepo.findAll()).thenReturn(List.of(override, automatic));
        when(instanceRepo.findAll()).thenReturn(List.of());

        List<HomeLayoutPlacement> stored = new ArrayList<>();
        when(placementRepo.saveAll(anyList())).thenAnswer(inv -> {
            stored.clear();
            stored.addAll(inv.getArgument(0));
            return stored;
        });
        when(placementRepo.findByLayoutKeyOrderByZoneAscSortOrderAscIdAsc("HOME")).thenAnswer(inv -> stored);

        HomeLayoutService service = new HomeLayoutService(legacyRepo, groupRepo, instanceRepo, placementRepo);
        var saved = service.update(new UpdateRequest(List.of(
                new ModuleRequest(ModuleKey.HERO_BANNERS.name(), Zone.CONTENT_TOP, 0, true),
                new ModuleRequest("PRODUCT_GROUP_19", Zone.CONTENT_TOP, 1, true),
                new ModuleRequest("PRODUCT_GROUP_20", Zone.CONTENT_TOP, 2, true)
        )));

        assertThat(saved).noneSatisfy(module ->
                assertThat(module.key()).isIn("PRODUCT_GROUP_19", "PRODUCT_GROUP_20"));
    }
}
