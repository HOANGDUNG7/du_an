package vn.novatek.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.dto.HomeLayoutDto.Module;
import vn.novatek.dto.HomeLayoutDto.ModuleRequest;
import vn.novatek.dto.HomeLayoutDto.UpdateRequest;
import vn.novatek.entity.HomeLayoutModule;
import vn.novatek.entity.HomeLayoutModule.ModuleKey;
import vn.novatek.entity.HomeLayoutPlacement;
import vn.novatek.entity.HomeModuleInstance;
import vn.novatek.entity.HomeProductGroup;
import vn.novatek.repository.HomeLayoutModuleRepository;
import vn.novatek.repository.HomeLayoutPlacementRepository;
import vn.novatek.repository.HomeModuleInstanceRepository;
import vn.novatek.repository.HomeProductGroupRepository;

@Service
@RequiredArgsConstructor
public class HomeLayoutService {
    private static final String DEFAULT_LAYOUT = "HOME";

    private final HomeLayoutModuleRepository legacyModules;
    private final HomeProductGroupRepository productGroups;
    private final HomeModuleInstanceRepository moduleInstances;
    private final HomeLayoutPlacementRepository placements;

    @Transactional(readOnly = true)
    public List<Module> publicModules() {
        List<HomeLayoutPlacement> rows = placements.findByLayoutKeyOrderByZoneAscSortOrderAscIdAsc(DEFAULT_LAYOUT);
        if (rows.isEmpty()) {
            return legacyPublicModules();
        }
        Map<Long, HomeProductGroup> groupMap = productGroups.findAll().stream()
                .collect(Collectors.toMap(HomeProductGroup::getId, Function.identity()));
        Map<Long, HomeModuleInstance> instanceMap = moduleInstances.findAll().stream()
                .collect(Collectors.toMap(HomeModuleInstance::getId, Function.identity()));

        List<Module> result = new ArrayList<>();
        for (HomeLayoutPlacement p : rows) {
            if (!p.isActive()) continue;
            if (!isRenderable(p.getModuleKey(), groupMap, instanceMap, true)) continue;
            result.add(Module.from(p, resolveTitle(p.getModuleKey(), groupMap, instanceMap)));
        }
        return ordered(result);
    }

    @Transactional(readOnly = true)
    public List<Module> adminModules() {
        List<HomeLayoutPlacement> rows = placements.findByLayoutKeyOrderByZoneAscSortOrderAscIdAsc(DEFAULT_LAYOUT);
        if (rows.isEmpty()) {
            return legacyAdminModules();
        }
        Map<Long, HomeProductGroup> groupMap = productGroups.findAll().stream()
                .collect(Collectors.toMap(HomeProductGroup::getId, Function.identity()));
        Map<Long, HomeModuleInstance> instanceMap = moduleInstances.findAll().stream()
                .collect(Collectors.toMap(HomeModuleInstance::getId, Function.identity()));

        List<Module> result = new ArrayList<>();
        for (HomeLayoutPlacement p : rows) {
            if (!isRenderable(p.getModuleKey(), groupMap, instanceMap, false)) continue;
            result.add(Module.from(p, resolveTitle(p.getModuleKey(), groupMap, instanceMap)));
        }
        return ordered(result);
    }

    @Transactional
    public List<Module> update(UpdateRequest request) {
        Map<Long, HomeProductGroup> groupMap = productGroups.findAll().stream()
                .collect(Collectors.toMap(HomeProductGroup::getId, Function.identity()));
        Map<Long, HomeModuleInstance> instanceMap = moduleInstances.findAll().stream()
                .collect(Collectors.toMap(HomeModuleInstance::getId, Function.identity()));

        Set<String> requestedKeys = new HashSet<>();
        Set<String> zoneOrders = new HashSet<>();
        List<HomeLayoutPlacement> nextPlacements = new ArrayList<>();

        for (ModuleRequest item : request.modules()) {
            String key = item.key().trim();
            if (!zoneOrders.add(item.zone() + ":" + item.sortOrder())) {
                throw ApiException.badRequest("Thứ tự module không được trùng trong cùng một vùng.");
            }
            if (!requestedKeys.add(key)) {
                throw ApiException.badRequest("Mỗi module chỉ được xuất hiện một lần trong bố cục.");
            }
            validateKey(key, groupMap, instanceMap);

            HomeLayoutPlacement placement = new HomeLayoutPlacement();
            placement.setLayoutKey(DEFAULT_LAYOUT);
            placement.setModuleKey(key);
            placement.setZone(item.zone());
            placement.setSortOrder(item.sortOrder());
            placement.setActive(Boolean.TRUE.equals(item.active()));
            nextPlacements.add(placement);
        }

        placements.deleteByLayoutKey(DEFAULT_LAYOUT);
        placements.flush();
        placements.saveAll(nextPlacements);
        return adminModules();
    }

    private List<Module> legacyPublicModules() {
        List<Module> result = new ArrayList<>(legacyModules.findByActiveTrueOrderByZoneAscSortOrderAscIdAsc().stream()
                .filter(HomeLayoutService::isManagedModule)
                .map(Module::from).toList());
        result.addAll(productGroups.findByActiveTrueOrderByZoneAscSortOrderAscIdAsc().stream()
                .filter(HomeLayoutService::isStandaloneGroup).map(Module::from).toList());
        return ordered(result);
    }

    private List<Module> legacyAdminModules() {
        List<Module> result = new ArrayList<>(legacyModules.findAllByOrderByZoneAscSortOrderAscIdAsc().stream()
                .filter(HomeLayoutService::isManagedModule)
                .map(Module::from).toList());
        result.addAll(productGroups.findAllByOrderByZoneAscSortOrderAscIdAsc().stream()
                .filter(HomeLayoutService::isStandaloneGroup).map(Module::from).toList());
        return ordered(result);
    }

    private void validateKey(String key, Map<Long, HomeProductGroup> groupMap, Map<Long, HomeModuleInstance> instanceMap) {
        if (staticKey(key) != null) return;
        if (key.startsWith("PRODUCT_GROUP_")) {
            Long id = parseId(key, "PRODUCT_GROUP_", "Nhóm sản phẩm trong bố cục không hợp lệ.");
            if (!groupMap.containsKey(id)) {
                throw ApiException.badRequest("Một nhóm sản phẩm trong bố cục không còn tồn tại.");
            }
            return;
        }
        if (key.startsWith("MODULE_")) {
            Long id = parseId(key, "MODULE_", "Bản thể module trong bố cục không hợp lệ.");
            if (!instanceMap.containsKey(id)) {
                throw ApiException.badRequest("Một bản thể module trong bố cục không còn tồn tại.");
            }
            return;
        }
        throw ApiException.badRequest("Module trang chủ không hợp lệ: " + key);
    }

    private boolean isRenderable(String key, Map<Long, HomeProductGroup> groupMap,
                                 Map<Long, HomeModuleInstance> instanceMap, boolean publicOnly) {
        if (staticKey(key) != null) return true;
        if (key.startsWith("PRODUCT_GROUP_")) {
            Long id = tryParseId(key, "PRODUCT_GROUP_");
            HomeProductGroup g = id == null ? null : groupMap.get(id);
            return g != null && isStandaloneGroup(g);
        }
        if (key.startsWith("MODULE_")) {
            Long id = tryParseId(key, "MODULE_");
            HomeModuleInstance inst = id == null ? null : instanceMap.get(id);
            if (inst == null) return false;
            return !publicOnly || inst.isActive();
        }
        return false;
    }

    private String resolveTitle(String key, Map<Long, HomeProductGroup> groupMap,
                                Map<Long, HomeModuleInstance> instanceMap) {
        if (key.startsWith("PRODUCT_GROUP_")) {
            Long id = tryParseId(key, "PRODUCT_GROUP_");
            HomeProductGroup g = id == null ? null : groupMap.get(id);
            return g != null ? g.getTitle() : null;
        }
        if (key.startsWith("MODULE_")) {
            Long id = tryParseId(key, "MODULE_");
            HomeModuleInstance inst = id == null ? null : instanceMap.get(id);
            return inst != null ? inst.getName() : null;
        }
        return null;
    }

    private static ModuleKey staticKey(String key) {
        try {
            return ModuleKey.valueOf(key);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static Long parseId(String key, String prefix, String errMsg) {
        try {
            return Long.parseLong(key.substring(prefix.length()));
        } catch (NumberFormatException ex) {
            throw ApiException.badRequest(errMsg);
        }
    }

    private static Long tryParseId(String key, String prefix) {
        try {
            return Long.parseLong(key.substring(prefix.length()));
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private static List<Module> ordered(List<Module> modules) {
        return modules.stream()
                .sorted(Comparator.comparingInt((Module module) -> module.zone() == HomeLayoutModule.Zone.CONTENT_TOP ? 0 : 1)
                        .thenComparingInt(Module::sortOrder)
                        .thenComparing(Module::key))
                .toList();
    }

    private static boolean isStandaloneGroup(HomeProductGroup group) {
        return group.getSource() == HomeProductGroup.Source.MANUAL && group.getCategory() == null;
    }

    private static boolean isManagedModule(HomeLayoutModule module) {
        return module.getModuleKey() != ModuleKey.NEW_PRODUCTS && module.getModuleKey() != ModuleKey.FEATURED_SETUPS;
    }
}
