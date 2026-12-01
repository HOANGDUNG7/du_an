package vn.novatek.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import vn.novatek.dto.CatalogDto.ProductListItem;
import vn.novatek.entity.HomeProductGroup;
import vn.novatek.entity.HomeLayoutModule;

public final class HomeProductGroupDto {
    private HomeProductGroupDto() {}

    public record ProductOption(Long id, String name, String categoryName, String thumbnailUrl, Long minPrice) {}

    public record AdminGroup(Long id, String title, HomeProductGroup.Source source, Long categoryId, String categoryName,
                             HomeLayoutModule.Zone zone, int sortOrder, boolean active,
                             List<ProductOption> products) {}

    public record PublicGroup(Long id, String title, Long categoryId, List<ProductListItem> products) {}

    public record SaveRequest(
            @NotBlank @Size(max = 120) String title,
            @NotNull HomeProductGroup.Source source,
            Long categoryId,
            @NotNull List<@NotNull Long> productIds) {}
}
