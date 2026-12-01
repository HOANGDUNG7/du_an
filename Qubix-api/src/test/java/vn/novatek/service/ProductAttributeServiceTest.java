package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductAttributeValue;
import vn.novatek.entity.ProductAttributeValueImage;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.common.ApiException;

class ProductAttributeServiceTest {
    @Test
    void storesConfigurationAndColorAsVariantValuesAndSharesColorGallery() {
        FileStorageService files = mock(FileStorageService.class);
        when(files.saveImage(any())).thenReturn("/uploads/silver.png");
        ProductAttributeService service = new ProductAttributeService(files);
        Product product = new Product();
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setName("16GB RAM + 512GB SSD");
        variant.setColorName("Bạc");
        variant.setColorHex("#dddddd");
        variant.setStatus(CatalogStatus.HIDDEN);
        product.getVariants().add(variant);

        service.synchronize(variant);

        assertEquals(2, variant.getAttributeValues().size());
        ProductAttributeValue color = service.colorValue(variant);
        assertNotNull(color);
        assertEquals("Bạc", color.getValue());
        assertEquals("#dddddd", color.getColorHex());

        service.addColorImage(color, new MockMultipartFile("file", "silver.png", "image/png", new byte[]{1}));
        assertEquals("/uploads/silver.png", variant.getImageUrl());
        assertEquals(1, color.getImages().size());
        variant.setImageOverrideUrl("/uploads/variant.png");
        assertEquals("/uploads/variant.png", variant.getImageUrl());
        variant.setImageOverrideUrl(null);

        ProductAttributeValueImage image = color.getImages().get(0);
        image.setId(9L);
        assertTrue(service.removeColorImage(color, 9L));
        assertNull(variant.getImageUrl());
        verify(files).delete("/uploads/silver.png");
    }

    @Test
    void retainsUnusedAttributeValuesUntilExplicitlyDeleted() {
        ProductAttributeService service = new ProductAttributeService(mock(FileStorageService.class));
        Product product = new Product();
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setName("8GB / 256GB");
        product.getVariants().add(variant);

        service.synchronize(variant);
        var configuration = product.getAttributes().get(0);
        var value = configuration.getValues().get(0);
        service.detach(variant);

        assertTrue(configuration.getValues().contains(value));
        assertTrue(value.getVariants().isEmpty());
    }

    @Test
    void preventsRemovingTheLastImageFromAColorWithAnActiveSku() {
        ProductAttributeService service = new ProductAttributeService(mock(FileStorageService.class));
        Product product = new Product();
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setName("16GB / 512GB");
        variant.setColorName("Silver");
        product.getVariants().add(variant);
        service.synchronize(variant);
        var color = service.colorValue(variant);
        ProductAttributeValueImage image = new ProductAttributeValueImage();
        image.setId(7L);
        image.setAttributeValue(color);
        image.setUrl("/silver.png");
        color.getImages().add(image);

        assertThrows(vn.novatek.common.ApiException.class, () -> service.removeColorImage(color, 7L));
    }

    @Test
    void doesNotCreateEmptyConfigurationOrColorOptionsForDefaultSku() {
        ProductAttributeService service = new ProductAttributeService(mock(FileStorageService.class));
        Product product = new Product();
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setName("Mặc định");
        product.getVariants().add(variant);

        service.synchronize(variant);

        assertTrue(variant.getAttributeValues().isEmpty());
        assertTrue(product.getAttributes().isEmpty());
    }

    @Test
    void includesEmptyAttributeGroupsInAdminButOmitsThemFromStorefront() {
        ProductAttributeService service = new ProductAttributeService(mock(FileStorageService.class));
        Product product = new Product();
        service.createAttribute(product, "cau_hinh", "Cấu hình", 0, "TEXT");

        var adminAttributes = service.allToDtos(product);
        assertEquals(1, adminAttributes.size());
        assertEquals("Cấu hình", adminAttributes.get(0).name());
        assertTrue(adminAttributes.get(0).values().isEmpty());
        assertTrue(service.toDtos(product, List.of()).isEmpty());
    }

    @Test
    void supportsArbitraryAttributesAndRejectsDuplicateGroupsOrCrossProductValues() {
        ProductAttributeService service = new ProductAttributeService(mock(FileStorageService.class));
        Product product = new Product();
        var storage = service.createAttribute(product, "storage", "Dung lượng", 2, "select");
        storage.setId(1L);
        var oneTb = service.addValue(product, "storage", "1 TB", null, 0, true);
        var twoTb = service.addValue(product, "storage", "2 TB", null, 1, true);
        oneTb.setId(41L);
        twoTb.setId(42L);
        var color = service.createAttribute(product, "finish", "Hoàn thiện", 3, "swatch");
        color.setId(2L);
        var black = service.addValue(product, "finish", "Đen", "#111111", 0, true);
        black.setId(43L);

        ProductVariant variant = new ProductVariant();
        service.assignValues(variant, service.findValues(product, List.of(41L, 43L)));

        assertEquals("storage", storage.getCode());
        assertEquals("#111111", black.getColorHex());
        assertEquals(2, variant.getAttributeValues().size());
        assertThrows(ApiException.class, () -> service.findValues(product, List.of(41L, 42L)));

        Product other = new Product();
        service.createAttribute(other, "storage", "Dung lượng", 0, "select");
        assertThrows(ApiException.class, () -> service.findValues(other, List.of(41L)));
    }

    @Test
    void preventsHidingAValueUsedByAnActiveVariantAndCreatesStableEmptyCombinationKey() {
        ProductAttributeService service = new ProductAttributeService(mock(FileStorageService.class));
        Product product = new Product();
        service.createAttribute(product, "material", "Chất liệu", 0, "select");
        ProductAttributeValue value = service.addValue(product, "material", "Aluminum", null, 0, true);
        value.setId(8L);
        ProductVariant variant = new ProductVariant();
        variant.setStatus(CatalogStatus.ACTIVE);
        service.assignValues(variant, List.of(value));

        assertThrows(ApiException.class, () -> service.updateValue(value, "Aluminum", null, null, false));
        String emptyKey = serviceKey(new ProductVariant());
        assertEquals(emptyKey, serviceKey(new ProductVariant()));
        assertEquals(64, emptyKey.length());
    }

    private static String serviceKey(ProductVariant variant) {
        return variant.calculateAttributeCombinationKey();
    }
}
