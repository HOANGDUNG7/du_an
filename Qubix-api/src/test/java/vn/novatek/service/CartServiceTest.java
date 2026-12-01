package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import vn.novatek.dto.CartDto.CartItemRequest;
import vn.novatek.entity.CartItem;
import vn.novatek.entity.Category;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductAttribute;
import vn.novatek.entity.ProductAttributeValue;
import vn.novatek.entity.ProductAttributeValueImage;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.repository.CartItemRepository;
import vn.novatek.repository.ProductVariantRepository;

class CartServiceTest {
    @Test
    void cartValidationAndAccountCartExposeFullAttributesAndPreferSkuImageOverride() {
        ProductVariant variant = variant();
        CartItem storedItem = new CartItem();
        storedItem.setUserId(7L);
        storedItem.setVariant(variant);
        storedItem.setQuantity(2);

        ProductVariantRepository variants = mock(ProductVariantRepository.class);
        CartItemRepository cart = mock(CartItemRepository.class);
        CatalogRules rules = mock(CatalogRules.class);
        when(variants.findByIdIn(anyCollection())).thenReturn(List.of(variant));
        when(cart.findByUserIdOrderByIdAsc(7L)).thenReturn(List.of(storedItem));
        when(rules.sellable(variant)).thenReturn(true);
        CartService service = new CartService(cart, variants, rules);

        var validated = service.validate(List.of(new CartItemRequest(91L, 1))).items().get(0);
        var stored = service.get(7L).items().get(0);

        assertEquals(91L, validated.variantId());
        assertEquals("Storage: 1 TB | Finish: Silver", validated.variantName());
        assertEquals("Silver", validated.colorName());
        assertEquals("#cccccc", validated.colorHex());
        assertEquals("/variant-override.png", validated.imageUrl());
        assertEquals(validated.variantName(), stored.variantName());
        assertEquals(validated.imageUrl(), stored.imageUrl());

        variant.setImageOverrideUrl(null);
        assertEquals("/finish-gallery.png", service.get(7L).items().get(0).imageUrl());
    }

    private static ProductVariant variant() {
        Product product = new Product();
        product.setId(3L);
        product.setName("Laptop");
        product.setSlug("laptop");
        Category category = new Category();
        category.setSlug("computers");
        product.setCategory(category);

        ProductVariant variant = new ProductVariant();
        variant.setId(91L);
        variant.setProduct(product);
        variant.setSku("LAP-1");
        variant.setName("Mặc định");
        variant.setColorName("Silver");
        variant.setColorHex("#cccccc");
        variant.setImageOverrideUrl("/variant-override.png");
        variant.setPrice(1000);
        variant.setStock(4);
        variant.setStatus(CatalogStatus.ACTIVE);

        addValue(variant, "storage", "Storage", "1 TB", 0, null);
        ProductAttributeValue finish = addValue(variant, "color", "Finish", "Silver", 1, null);
        ProductAttributeValueImage galleryImage = new ProductAttributeValueImage();
        galleryImage.setId(2L);
        galleryImage.setAttributeValue(finish);
        galleryImage.setUrl("/finish-gallery.png");
        finish.getImages().add(galleryImage);
        return variant;
    }

    private static ProductAttributeValue addValue(ProductVariant variant, String code, String name,
                                                  String valueName, int sortOrder, String colorHex) {
        ProductAttribute attribute = new ProductAttribute();
        attribute.setId((long) sortOrder + 1);
        attribute.setProduct(variant.getProduct());
        attribute.setCode(code);
        attribute.setName(name);
        attribute.setSortOrder(sortOrder);
        ProductAttributeValue value = new ProductAttributeValue();
        value.setId((long) sortOrder + 11);
        value.setAttribute(attribute);
        value.setValue(valueName);
        value.setSortOrder(0);
        value.setColorHex(colorHex);
        attribute.getValues().add(value);
        variant.getAttributeValues().add(value);
        return value;
    }
}
