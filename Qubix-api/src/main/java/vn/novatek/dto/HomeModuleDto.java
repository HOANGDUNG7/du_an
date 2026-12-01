package vn.novatek.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.Map;
import vn.novatek.entity.HomeModuleInstance.ModuleType;

public final class HomeModuleDto {
    private HomeModuleDto() {}

    public record Item(
            Long id,
            String key,
            ModuleType type,
            String name,
            Map<String, Object> config,
            boolean active,
            Instant updatedAt) {}

    public record SaveRequest(
            @NotNull ModuleType type,
            @NotBlank @Size(max = 120) String name,
            Map<String, Object> config,
            Boolean active) {}
}
