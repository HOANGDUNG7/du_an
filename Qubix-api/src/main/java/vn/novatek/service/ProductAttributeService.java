package vn.novatek.service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.common.ApiException;
import vn.novatek.common.Texts;
import vn.novatek.dto.CatalogDto.ProductAttributeDto;
import vn.novatek.dto.CatalogDto.ProductAttributeImageDto;
import vn.novatek.dto.CatalogDto.ProductAttributeValueDto;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductAttribute;
import vn.novatek.entity.ProductAttributeValue;
import vn.novatek.entity.ProductAttributeValueImage;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.CatalogStatus;

@Service
@RequiredArgsConstructor
public class ProductAttributeService {
    public static final String CONFIGURATION = "configuration";
    public static final String COLOR = "color";
    private static final String DEFAULT_CONFIGURATION = "Mặc định";
    private static final int MAX_VALUE_IMAGES = 8;

    private final FileStorageService files;

    public void synchronize(ProductVariant variant) {
        List<ProductAttributeValue> legacyValues = new ArrayList<>();
        String configuration = Texts.blankToNull(variant.getName());
        if (configuration != null && !configuration.equalsIgnoreCase(DEFAULT_CONFIGURATION)) {
            legacyValues.add(value(variant.getProduct(), CONFIGURATION, "Cấu hình", configuration, null));
        }

        String colorName = Texts.blankToNull(variant.getColorName());
        if (colorName != null) {
            legacyValues.add(value(variant.getProduct(), COLOR, "Màu sắc", colorName,
                    Texts.blankToNull(variant.getColorHex())));
        }
        assignValues(variant, legacyValues);
    }

    public void detach(ProductVariant variant) {
        variant.getAttributeValues().forEach(value -> value.getVariants().remove(variant));
        variant.getAttributeValues().clear();
    }

    public ProductAttributeValue addValue(Product product, String code, String rawValue, String colorHex, Integer sortOrder) {
        ProductAttribute attribute = getAttribute(product, code);
        return addValue(attribute, rawValue, colorHex, sortOrder, true);
    }

    public ProductAttributeValue addValue(Product product, String code, String rawValue, String colorHex,
                                          Integer sortOrder, Boolean active) {
        return addValue(getAttribute(product, code), rawValue, colorHex, sortOrder, active == null || active);
    }

    private ProductAttributeValue addValue(ProductAttribute attribute, String rawValue, String colorHex,
                                           Integer sortOrder, boolean active) {
        String normalized = rawValue.trim();
        if (attribute.getValues().stream().anyMatch(value -> value.getValue().equalsIgnoreCase(normalized))) {
            throw ApiException.invalid("value", "Giá trị này đã tồn tại.");
        }
        ProductAttributeValue value = new ProductAttributeValue();
        value.setAttribute(attribute);
        value.setValue(normalized);
        value.setColorHex(supportsColorHex(attribute) ? Texts.blankToNull(colorHex) : null);
        value.setSortOrder(sortOrder == null ? attribute.getValues().size() : sortOrder);
        value.setActive(active);
        attribute.getValues().add(value);
        return value;
    }

    public ProductAttributeValue findValue(Product product, Long valueId, String expectedCode) {
        if (valueId == null) return null;
        return product.getAttributes().stream()
                .filter(attribute -> expectedCode == null || expectedCode.equals(attribute.getCode()))
                .flatMap(attribute -> attribute.getValues().stream())
                .filter(value -> value.getId().equals(valueId))
                .findFirst()
                .orElseThrow(() -> ApiException.invalid("attributeValueId", "Giá trị thuộc tính không thuộc sản phẩm này."));
    }

    public List<ProductAttributeValue> findValues(Product product, List<Long> valueIds) {
        if (valueIds == null) return List.of();
        if (new HashSet<>(valueIds).size() != valueIds.size()) {
            throw ApiException.invalid("attributeValueIds", "Không thể chọn lặp lại cùng một giá trị.");
        }
        List<ProductAttributeValue> found = new ArrayList<>();
        Set<Long> attributeIds = new HashSet<>();
        for (Long valueId : valueIds) {
            ProductAttributeValue value = product.getAttributes().stream()
                    .flatMap(attribute -> attribute.getValues().stream())
                    .filter(candidate -> candidate.getId().equals(valueId))
                    .findFirst()
                    .orElseThrow(() -> ApiException.invalid("attributeValueIds",
                            "Mọi giá trị phải thuộc sản phẩm này."));
            if (!attributeIds.add(value.getAttribute().getId())) {
                throw ApiException.invalid("attributeValueIds", "Chỉ được chọn một giá trị cho mỗi thuộc tính.");
            }
            if (!value.isActive()) {
                throw ApiException.invalid("attributeValueIds", "Không thể chọn giá trị thuộc tính đang bị ẩn.");
            }
            found.add(value);
        }
        return found;
    }

    public void assignValues(ProductVariant variant, Collection<ProductAttributeValue> values) {
        variant.getAttributeValues().forEach(value -> value.getVariants().remove(variant));
        variant.getAttributeValues().clear();
        values.forEach(value -> {
            variant.getAttributeValues().add(value);
            value.getVariants().add(variant);
        });
        ProductAttributeValue configuration = variant.getAttributeValues().stream()
                .filter(value -> isConfigurationAttribute(value.getAttribute())).findFirst().orElse(null);
        variant.setName(configuration == null ? DEFAULT_CONFIGURATION : configuration.getValue());
        ProductAttributeValue color = colorValue(variant);
        variant.setColorName(color == null ? null : color.getValue());
        variant.setColorHex(color == null ? null : color.getColorHex());
    }

    public ProductAttribute createAttribute(Product product, String rawCode, String rawName,
                                            int sortOrder, String displayType) {
        String code = normalizeCode(rawCode);
        if (product.getAttributes().stream().anyMatch(attribute -> attribute.getCode().equalsIgnoreCase(code))) {
            throw ApiException.invalid("code", "Mã thuộc tính này đã tồn tại.");
        }
        ProductAttribute attribute = new ProductAttribute();
        attribute.setProduct(product);
        attribute.setCode(code);
        attribute.setName(rawName.trim());
        attribute.setSortOrder(sortOrder);
        attribute.setDisplayType(displayType.trim());
        product.getAttributes().add(attribute);
        return attribute;
    }

    public void updateAttribute(ProductAttribute attribute, String rawCode, String rawName,
                                int sortOrder, String displayType) {
        String code = normalizeCode(rawCode);
        boolean duplicate = attribute.getProduct().getAttributes().stream()
                .anyMatch(other -> other != attribute && other.getCode().equalsIgnoreCase(code));
        if (duplicate) throw ApiException.invalid("code", "Mã thuộc tính này đã tồn tại.");
        String previousCode = attribute.getCode();
        attribute.setCode(code);
        attribute.setName(rawName.trim());
        attribute.setSortOrder(sortOrder);
        attribute.setDisplayType(displayType.trim());
        if (COLOR.equals(previousCode) && !COLOR.equals(code)) {
            attribute.getValues().forEach(value -> value.getVariants().forEach(variant -> {
                if (variant.getColorName() != null && variant.getColorName().equals(value.getValue())) {
                    variant.setColorName(null);
                    variant.setColorHex(null);
                }
            }));
        }
        if (CONFIGURATION.equals(previousCode) && !CONFIGURATION.equals(code)) {
            attribute.getValues().forEach(value -> value.getVariants().forEach(variant ->
                    variant.setName(DEFAULT_CONFIGURATION)));
        }
        if (COLOR.equals(code)) {
            attribute.getValues().forEach(value -> {
                value.getVariants().forEach(variant -> {
                    variant.setColorName(value.getValue());
                    variant.setColorHex(value.getColorHex());
                });
            });
        }
        if (CONFIGURATION.equals(code)) {
            attribute.getValues().forEach(value ->
                    value.getVariants().forEach(variant -> variant.setName(value.getValue())));
        }
    }

    public void deleteAttribute(ProductAttribute attribute) {
        if (attribute.getValues().stream().anyMatch(value -> !value.getVariants().isEmpty())) {
            throw ApiException.conflict("ATTRIBUTE_IN_USE", "Thuộc tính đang được SKU sử dụng. Hãy đổi SKU trước.");
        }
        attribute.getValues().forEach(value -> value.getImages().forEach(image -> files.delete(image.getUrl())));
        attribute.getProduct().getAttributes().remove(attribute);
    }

    public void reorderAttributes(Product product, List<Long> attributeIds) {
        if (attributeIds.size() != product.getAttributes().size()
                || new HashSet<>(attributeIds).size() != attributeIds.size()
                || !new HashSet<>(attributeIds).equals(product.getAttributes().stream()
                        .map(ProductAttribute::getId).collect(java.util.stream.Collectors.toSet()))) {
            throw ApiException.invalid("attributeIds", "Danh sách thứ tự phải chứa đúng các thuộc tính của sản phẩm.");
        }
        for (int i = 0; i < attributeIds.size(); i++) {
            Long id = attributeIds.get(i);
            product.getAttributes().stream().filter(attribute -> attribute.getId().equals(id)).findFirst().orElseThrow()
                    .setSortOrder(i);
        }
        product.getAttributes().sort(java.util.Comparator.comparingInt(ProductAttribute::getSortOrder)
                .thenComparing(ProductAttribute::getId));
    }

    public void updateValue(ProductAttributeValue value, String rawValue, String colorHex, Integer sortOrder,
                            Boolean active) {
        String normalized = rawValue.trim();
        boolean duplicate = value.getAttribute().getValues().stream()
                .anyMatch(other -> !other.getId().equals(value.getId()) && other.getValue().equalsIgnoreCase(normalized));
        if (duplicate) throw ApiException.invalid("value", "Giá trị này đã tồn tại.");
        value.setValue(normalized);
        value.setColorHex(supportsColorHex(value.getAttribute()) ? Texts.blankToNull(colorHex) : null);
        if (sortOrder != null) value.setSortOrder(sortOrder);
        if (Boolean.FALSE.equals(active) && value.getVariants().stream()
                .anyMatch(variant -> variant.getStatus() == CatalogStatus.ACTIVE)) {
            throw ApiException.conflict("ACTIVE_ATTRIBUTE_VALUE_IN_USE",
                    "Không thể ẩn giá trị đang được SKU bán.");
        }
        if (active != null) value.setActive(active);
        if (isColorAttribute(value.getAttribute())) {
            value.getVariants().forEach(variant -> {
                variant.setColorName(value.getValue());
                variant.setColorHex(value.getColorHex());
            });
        } else if (isConfigurationAttribute(value.getAttribute())) {
            value.getVariants().forEach(variant -> variant.setName(value.getValue()));
        }
    }

    public void deleteValue(ProductAttribute attribute, ProductAttributeValue value) {
        if (!value.getVariants().isEmpty()) {
            throw ApiException.conflict("ATTRIBUTE_VALUE_IN_USE", "Giá trị đang được SKU sử dụng. Hãy xóa hoặc đổi SKU trước.");
        }
        value.getImages().forEach(image -> files.delete(image.getUrl()));
        attribute.getValues().remove(value);
    }

    public void reorderValues(ProductAttribute attribute, List<Long> valueIds) {
        if (valueIds.size() != attribute.getValues().size()
                || new HashSet<>(valueIds).size() != valueIds.size()
                || !new HashSet<>(valueIds).equals(attribute.getValues().stream()
                        .map(ProductAttributeValue::getId).collect(java.util.stream.Collectors.toSet()))) {
            throw ApiException.invalid("valueIds", "Danh sách thứ tự phải chứa đúng các giá trị của thuộc tính.");
        }
        for (int i = 0; i < valueIds.size(); i++) {
            Long valueId = valueIds.get(i);
            attribute.getValues().stream().filter(value -> value.getId().equals(valueId)).findFirst().orElseThrow()
                    .setSortOrder(i);
        }
        attribute.getValues().sort(java.util.Comparator.comparingInt(ProductAttributeValue::getSortOrder)
                .thenComparing(ProductAttributeValue::getId));
    }

    public ProductAttributeValue colorValue(ProductVariant variant) {
        return variant.getAttributeValues().stream()
                .filter(value -> isColorAttribute(value.getAttribute()))
                .findFirst()
                .orElse(null);
    }

    public void addColorImage(ProductAttributeValue color, MultipartFile file) {
        if (color.getImages().size() >= MAX_VALUE_IMAGES) {
            throw ApiException.invalid("file", "Mỗi giá trị thuộc tính có thể có tối đa 8 hình ảnh.");
        }
        String url = files.saveImage(file);
        ProductAttributeValueImage image = new ProductAttributeValueImage();
        image.setAttributeValue(color);
        image.setUrl(url);
        image.setAlt(color.getValue());
        image.setSortOrder(color.getImages().size());
        color.getImages().add(image);
    }

    public boolean removeColorImage(ProductAttributeValue color, Long imageId) {
        if (color.getImages().size() == 1 && COLOR.equals(color.getAttribute().getCode()) && color.getVariants().stream()
                .anyMatch(variant -> variant.getStatus() == CatalogStatus.ACTIVE)) {
            throw ApiException.conflict("LAST_ACTIVE_COLOR_IMAGE",
                    "Màu đang bán phải có ít nhất một ảnh. Hãy ẩn các SKU cùng màu trước.");
        }
        ProductAttributeValueImage image = color.getImages().stream()
                .filter(candidate -> candidate.getId().equals(imageId))
                .findFirst()
                .orElse(null);
        if (image == null) return false;
        color.getImages().remove(image);
        files.delete(image.getUrl());
        reindexImages(color);
        return true;
    }

    public void reorderColorImages(ProductAttributeValue color, List<Long> imageIds) {
        if (imageIds.size() != color.getImages().size()
                || new HashSet<>(imageIds).size() != imageIds.size()
                || !new HashSet<>(imageIds).equals(color.getImages().stream()
                        .map(ProductAttributeValueImage::getId).collect(java.util.stream.Collectors.toSet()))) {
            throw ApiException.invalid("imageIds", "Danh sách thứ tự phải chứa đúng các ảnh của màu.");
        }
        for (int i = 0; i < imageIds.size(); i++) {
            Long imageId = imageIds.get(i);
            color.getImages().stream().filter(image -> image.getId().equals(imageId)).findFirst().orElseThrow()
                    .setSortOrder(i);
        }
        color.getImages().sort(java.util.Comparator.comparingInt(ProductAttributeValueImage::getSortOrder)
                .thenComparing(ProductAttributeValueImage::getId));
    }

    public List<ProductAttributeDto> toDtos(Product product, Collection<ProductVariant> variants) {
        Set<Long> usedValueIds = new HashSet<>();
        for (ProductVariant variant : variants) {
            variant.getAttributeValues().forEach(value -> usedValueIds.add(value.getId()));
        }
        return toDtos(product, usedValueIds, false, false);
    }

    public List<ProductAttributeDto> allToDtos(Product product) {
        Set<Long> allValueIds = new HashSet<>();
        product.getAttributes().forEach(attribute ->
                attribute.getValues().forEach(value -> allValueIds.add(value.getId())));
        return toDtos(product, allValueIds, true, true);
    }

    private List<ProductAttributeDto> toDtos(Product product, Set<Long> valueIds, boolean includeInactive,
                                             boolean includeEmptyAttributes) {
        return product.getAttributes().stream()
                .map(attribute -> new ProductAttributeDto(
                        attribute.getId(),
                        attribute.getCode(),
                        attribute.getName(),
                        attribute.getSortOrder(),
                        attribute.getDisplayType(),
                        attribute.getValues().stream()
                                .filter(value -> valueIds.contains(value.getId()) && (includeInactive || value.isActive()))
                                .map(value -> new ProductAttributeValueDto(
                                        value.getId(),
                                        value.getValue(),
                                        value.getColorHex(),
                                        value.getSortOrder(),
                                        value.isActive(),
                                        value.getImages().stream()
                                                .map(image -> new ProductAttributeImageDto(
                                                        image.getId(), image.getUrl(), image.getAlt(), image.getSortOrder()))
                                                .toList()))
                                .toList()))
                .filter(attribute -> includeEmptyAttributes || !attribute.values().isEmpty())
                .toList();
    }

    public List<String> imageUrls(Product product) {
        return product.getAttributes().stream()
                .flatMap(attribute -> attribute.getValues().stream())
                .flatMap(value -> value.getImages().stream())
                .map(ProductAttributeValueImage::getUrl)
                .toList();
    }

    private ProductAttributeValue value(Product product, String code, String label, String rawValue, String colorHex) {
        String normalized = rawValue.trim();
        ProductAttribute attribute = legacyAttribute(product, code, label);
        ProductAttributeValue value = attribute.getValues().stream()
                .filter(candidate -> candidate.getValue().equalsIgnoreCase(normalized))
                .findFirst()
                .orElseGet(() -> {
                    ProductAttributeValue created = new ProductAttributeValue();
                    created.setAttribute(attribute);
                    created.setValue(normalized);
                    created.setColorHex(colorHex);
                    created.setSortOrder(attribute.getValues().size());
                    attribute.getValues().add(created);
                    return created;
                });
        if (COLOR.equals(code) && colorHex != null) value.setColorHex(colorHex);
        return value;
    }

    public ProductAttribute getAttribute(Product product, String code) {
        return product.getAttributes().stream()
                .filter(candidate -> candidate.getCode().equals(code))
                .findFirst()
                .orElseThrow(ApiException::notFound);
    }

    private ProductAttribute legacyAttribute(Product product, String code, String label) {
        return product.getAttributes().stream()
                .filter(candidate -> candidate.getCode().equals(code))
                .findFirst()
                .orElseGet(() -> {
                    ProductAttribute created = new ProductAttribute();
                    created.setProduct(product);
                    created.setCode(code);
                    created.setName(label);
                    created.setSortOrder(CONFIGURATION.equals(code) ? 0 : 1);
                    created.setDisplayType(COLOR.equals(code) ? "color" : "select");
                    product.getAttributes().add(created);
                    return created;
                });
    }

    private static String normalizeCode(String rawCode) {
        String code = rawCode.trim().toLowerCase(java.util.Locale.ROOT);
        if (!code.matches("[a-z0-9_-]+")) {
            throw ApiException.invalid("code", "Mã thuộc tính chỉ gồm chữ thường, số, gạch ngang hoặc gạch dưới.");
        }
        return code;
    }

    public static boolean isColorAttribute(ProductAttribute attribute) {
        if (attribute == null) return false;
        return COLOR.equalsIgnoreCase(attribute.getCode())
                || "mau_sac".equalsIgnoreCase(attribute.getCode())
                || "mau".equalsIgnoreCase(attribute.getCode())
                || "color".equalsIgnoreCase(attribute.getDisplayType())
                || "swatch".equalsIgnoreCase(attribute.getDisplayType());
    }

    public static boolean isConfigurationAttribute(ProductAttribute attribute) {
        if (attribute == null) return false;
        return CONFIGURATION.equalsIgnoreCase(attribute.getCode())
                || "cau_hinh".equalsIgnoreCase(attribute.getCode());
    }

    private static boolean supportsColorHex(ProductAttribute attribute) {
        return isColorAttribute(attribute);
    }

    private static void reindexImages(ProductAttributeValue color) {
        for (int i = 0; i < color.getImages().size(); i++) {
            color.getImages().get(i).setSortOrder(i);
        }
    }
}
