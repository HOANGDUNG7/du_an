package vn.novatek.mapper;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.novatek.dto.AdminDto.BrandAdmin;
import vn.novatek.dto.AdminDto.MovementDto;
import vn.novatek.entity.Brand;
import vn.novatek.entity.StockMovement;

@Mapper
public interface InventoryMapper {

    @Mapping(target = "sku", source = "variant.sku")
    @Mapping(target = "variantName", source = "variant.name")
    @Mapping(target = "productName", source = "variant.product.name")
    MovementDto toDto(StockMovement movement);

    @Mapping(target = "productCount", ignore = true)
    BrandAdmin toBrandAdmin(Brand brand);
}
