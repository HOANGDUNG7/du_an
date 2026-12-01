package vn.novatek.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.dto.HomeModuleDto.Item;
import vn.novatek.dto.HomeModuleDto.SaveRequest;
import vn.novatek.entity.HomeModuleInstance;
import vn.novatek.repository.HomeLayoutPlacementRepository;
import vn.novatek.repository.HomeModuleInstanceRepository;

@Service
@RequiredArgsConstructor
public class HomeModuleService {
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final HomeModuleInstanceRepository repository;
    private final HomeLayoutPlacementRepository placements;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<Item> publicList() {
        return repository.findByActiveTrueOrderByIdAsc().stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<Item> adminList() {
        return repository.findAllByOrderByIdDesc().stream().map(this::toDto).toList();
    }

    @Transactional
    public Item create(SaveRequest request) {
        HomeModuleInstance entity = new HomeModuleInstance();
        apply(entity, request);
        return toDto(repository.save(entity));
    }

    @Transactional
    public Item update(Long id, SaveRequest request) {
        HomeModuleInstance entity = repository.findById(id)
                .orElseThrow(ApiException::notFound);
        apply(entity, request);
        return toDto(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        if (!repository.existsById(id)) {
            throw ApiException.notFound();
        }
        placements.deleteByModuleKey("MODULE_" + id);
        repository.deleteById(id);
    }

    private void apply(HomeModuleInstance entity, SaveRequest request) {
        entity.setType(request.type());
        entity.setName(request.name().trim());
        entity.setActive(request.active() == null || request.active());
        Map<String, Object> config = request.config() == null ? Collections.emptyMap() : request.config();
        try {
            entity.setConfigJson(objectMapper.writeValueAsString(config));
        } catch (Exception ex) {
            throw ApiException.badRequest("Cấu hình module không hợp lệ.");
        }
    }

    private Item toDto(HomeModuleInstance entity) {
        Map<String, Object> config;
        try {
            config = objectMapper.readValue(entity.getConfigJson(), MAP_TYPE);
        } catch (Exception ex) {
            config = Collections.emptyMap();
        }
        return new Item(
                entity.getId(),
                "MODULE_" + entity.getId(),
                entity.getType(),
                entity.getName(),
                config,
                entity.isActive(),
                entity.getUpdatedAt()
        );
    }
}
