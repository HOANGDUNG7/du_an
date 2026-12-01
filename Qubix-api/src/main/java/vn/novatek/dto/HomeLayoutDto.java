package vn.novatek.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import vn.novatek.entity.HomeLayoutModule;
import vn.novatek.entity.HomeLayoutPlacement;

public final class HomeLayoutDto {
    private HomeLayoutDto() {}

    public record Module(String key, String title, HomeLayoutModule.Zone zone, int sortOrder, boolean active) {
        public static Module from(HomeLayoutModule module) {
            return new Module(module.getModuleKey().name(), null, module.getZone(), module.getSortOrder(), module.isActive());
        }

        public static Module from(vn.novatek.entity.HomeProductGroup group) {
            return new Module("PRODUCT_GROUP_" + group.getId(), group.getTitle(), group.getZone(),
                    group.getSortOrder(), group.isActive());
        }

        public static Module from(HomeLayoutPlacement placement, String title) {
            return new Module(placement.getModuleKey(), title, placement.getZone(), placement.getSortOrder(), placement.isActive());
        }
    }

    public record ModuleRequest(
            @NotBlank @Size(max = 64) String key,
            @NotNull HomeLayoutModule.Zone zone,
            @NotNull @Min(0) Integer sortOrder,
            @NotNull Boolean active) {}

    public record UpdateRequest(@NotNull List<@NotNull @Valid ModuleRequest> modules) {}
}
