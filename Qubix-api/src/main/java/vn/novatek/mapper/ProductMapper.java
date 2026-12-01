package vn.novatek.mapper;

import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.novatek.dto.AdminDto.ImageAdmin;
import vn.novatek.dto.AdminDto.VariantAdmin;
import vn.novatek.dto.CatalogDto.ImageDto;
import vn.novatek.dto.CatalogDto.SpecDto;
import vn.novatek.dto.CatalogDto.VariantBrief;
import vn.novatek.dto.CatalogDto.VariantDetail;
import vn.novatek.entity.ProductImage;
import vn.novatek.entity.ProductSpec;
import vn.novatek.entity.ProductVariant;
import vn.novatek.entity.ProductAttributeValue;

@Mapper
public interface ProductMapper {

    @Mapping(target = "salePrice", expression = "java(variant.validSalePrice())")
    VariantBrief toBrief(ProductVariant variant);

    List<VariantBrief> toBriefs(List<ProductVariant> variants);

    @Mapping(target = "salePrice", expression = "java(variant.validSalePrice())")
    @Mapping(target = "attributeValueIds", source = "attributeValues")
    @Mapping(target = "imageOverrideUrl", source = "imageOverrideUrl")
    VariantDetail toDetail(ProductVariant variant);

    List<VariantDetail> toDetails(List<ProductVariant> variants);

    @Mapping(target = "effectiveThreshold", ignore = true)
    @Mapping(target = "stockState", ignore = true)
    @Mapping(target = "attributeValueIds", source = "attributeValues")
    @Mapping(target = "imageOverrideUrl", source = "imageOverrideUrl")
    VariantAdmin toAdmin(ProductVariant variant);

    default List<Long> mapAttributeValueIds(List<ProductAttributeValue> values) {
        return values == null ? List.of() : values.stream().map(ProductAttributeValue::getId).toList();
    }

    ImageDto toImage(ProductImage image);

    ImageAdmin toImageAdmin(ProductImage image);

    @Mapping(target = "name", source = "specName")
    @Mapping(target = "value", source = "specValue")
    SpecDto toSpec(ProductSpec spec);
}
