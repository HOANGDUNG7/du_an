package vn.novatek.service;

import org.springframework.stereotype.Component;
import vn.novatek.entity.Category;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductVariant;
import vn.novatek.enums.CatalogStatus;

/** Quy tắc hiển thị/được phép bán dùng chung cho giỏ hàng và đặt hàng. */
@Component
public class CatalogRules {

    /** Phiên bản, sản phẩm, thương hiệu, danh mục và danh mục cha đều đang ACTIVE. */
    public boolean sellable(ProductVariant v) {
        if (v == null || v.getStatus() != CatalogStatus.ACTIVE) return false;
        Product p = v.getProduct();
        if (p == null || p.getStatus() != CatalogStatus.ACTIVE) return false;
        if (p.getBrand() != null && p.getBrand().getStatus() != CatalogStatus.ACTIVE) return false;
        Category c = p.getCategory();
        if (c == null || c.getStatus() != CatalogStatus.ACTIVE) return false;
        return c.getParent() == null || c.getParent().getStatus() == CatalogStatus.ACTIVE;
    }
}
