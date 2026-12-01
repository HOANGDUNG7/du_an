package vn.novatek.service;

import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.CatalogStatus;

/**
 * Cập nhật các cột suy ra của sản phẩm (giá thấp nhất, còn hàng) từ phiên bản ACTIVE.
 * Gọi sau mọi thay đổi phiên bản hoặc tồn kho, trong cùng giao dịch.
 */
@Service
public class ProductSyncService {

    public void refresh(Product p) {
        List<ProductVariant> active = p.getVariants().stream()
                .filter(v -> v.getStatus() == CatalogStatus.ACTIVE).toList();
        if (active.isEmpty()) {
            p.setMinPrice(null);
            p.setMinListPrice(null);
            p.setInStock(false);
            return;
        }
        ProductVariant cheapest = active.stream()
                .min(Comparator.comparingLong(ProductVariant::effectivePrice).thenComparing(ProductVariant::getId))
                .orElseThrow();
        p.setMinPrice(cheapest.effectivePrice());
        p.setMinListPrice(cheapest.getPromoPrice() != null && cheapest.getPromoPrice() > 0 && cheapest.getPromoPrice() < cheapest.getPrice() ? cheapest.getPrice() : null);
        p.setInStock(active.stream().anyMatch(v -> v.getStock() > 0));
    }
}
