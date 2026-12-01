package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.CartDto.CartItemRequest;
import vn.novatek.dto.OrderDto.CreateOrderRequest;
import vn.novatek.dto.OrderDto.ShippingAddress;
import vn.novatek.entity.Category;
import vn.novatek.entity.Order;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductAttribute;
import vn.novatek.entity.ProductAttributeValue;
import vn.novatek.entity.ProductAttributeValueImage;
import vn.novatek.entity.ProductVariant;
import vn.novatek.entity.User;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.enums.Role;
import vn.novatek.mapper.OrderMapperImpl;
import vn.novatek.repository.*;
import vn.novatek.security.AuthUser;

class OrderVariantSnapshotTest {
    @Test
    void checkoutSnapshotsFullVariantLabelAndUsesExactVariantsOverrideImage() {
        ProductVariant variant = variant();
        OrderRepository orders = mock(OrderRepository.class);
        ProductVariantRepository variants = mock(ProductVariantRepository.class);
        UserRepository users = mock(UserRepository.class);
        CatalogRules rules = mock(CatalogRules.class);
        when(variants.lockAllByIdIn(anyCollection())).thenReturn(List.of(variant));
        when(users.getReferenceById(7L)).thenReturn(new User());
        when(rules.sellable(variant)).thenReturn(true);
        when(orders.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(501L);
            return order;
        });

        AppProperties properties = new AppProperties(0, 100_000, 24, 3, 5, 8, 5, 15, 30,
                "", "", new AppProperties.Jwt("secret", 60), new AppProperties.Mail(false, ""),
                new AppProperties.Cors(List.of()), new AppProperties.Seed("", "", false),
                new AppProperties.Store("", "", "", "", "", "", ""));
        OrderService service = new OrderService(orders, mock(OrderStatusHistoryRepository.class),
                mock(PaymentEventRepository.class), mock(RefundRepository.class), mock(OrderNoteRepository.class),
                variants, mock(ProductRepository.class), users, mock(CartItemRepository.class),
                mock(InventoryService.class), rules, mock(OrderCodeGenerator.class), new OrderMapperImpl(),
                properties, mock(ApplicationEventPublisher.class));

        var response = service.create(new AuthUser(7L, "buyer@example.test", "Buyer", Role.CUSTOMER),
                new CreateOrderRequest(List.of(new CartItemRequest(91L, 1)),
                        new ShippingAddress("Buyer", "0912345678", "Province", "Ward", "Address"),
                        PaymentMethod.COD, null));

        assertEquals(91L, response.items().get(0).variantId());
        assertEquals("Storage: 1 TB | Finish: Silver", response.items().get(0).variantName());
        assertEquals("/variant-override.png", response.items().get(0).imageUrl());
        ArgumentCaptor<Order> snapshot = ArgumentCaptor.forClass(Order.class);
        verify(orders).save(snapshot.capture());
        assertEquals(response.items().get(0).variantName(), snapshot.getValue().getItems().get(0).getVariantName());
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

        addValue(variant, "storage", "Storage", "1 TB", 0);
        ProductAttributeValue color = addValue(variant, "color", "Finish", "Silver", 1);
        ProductAttributeValueImage galleryImage = new ProductAttributeValueImage();
        galleryImage.setId(2L);
        galleryImage.setAttributeValue(color);
        galleryImage.setUrl("/finish-gallery.png");
        color.getImages().add(galleryImage);
        return variant;
    }

    private static ProductAttributeValue addValue(ProductVariant variant, String code, String name,
                                                  String valueName, int sortOrder) {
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
        attribute.getValues().add(value);
        variant.getAttributeValues().add(value);
        return value;
    }
}
