package vn.novatek.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.dto.CartDto.*;
import vn.novatek.entity.CartItem;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductVariant;
import vn.novatek.repository.CartItemRepository;
import vn.novatek.repository.ProductVariantRepository;

/** Giỏ hàng không giữ tồn kho; giá và tồn kho luôn là giá trị hiện tại. */
@Service
@RequiredArgsConstructor
public class CartService {
    private final CartItemRepository cart;
    private final ProductVariantRepository variants;
    private final CatalogRules rules;

    /** Giỏ tạm của khách chưa đăng nhập: tính lại giá, tồn kho (công khai). */
    @Transactional(readOnly = true)
    public CartResponse validate(List<CartItemRequest> items) {
        Map<Long, Integer> wanted = aggregateQuantities(items);
        Map<Long, ProductVariant> byId = variants.findByIdIn(wanted.keySet()).stream()
                .collect(Collectors.toMap(ProductVariant::getId, Function.identity()));
        List<CartLine> lines = new ArrayList<>();
        wanted.forEach((id, q) -> lines.add(line(id, q, byId.get(id))));
        return new CartResponse(lines);
    }

    @Transactional(readOnly = true)
    public CartResponse get(Long userId) {
        List<CartLine> lines = cart.findByUserIdOrderByIdAsc(userId).stream()
                .map(ci -> line(ci.getVariant().getId(), ci.getQuantity(), ci.getVariant())).toList();
        return new CartResponse(lines);
    }

    /** Đặt số lượng tuyệt đối; vượt tồn kho thì hạ về tồn kho; không bán được thì 409. */
    @Transactional
    public CartResponse setQuantity(Long userId, Long variantId, int quantity) {
        if (quantity < 0 || quantity > 999) throw ApiException.invalid("quantity", "Số lượng không hợp lệ.");
        if (quantity == 0) return remove(userId, variantId);
        ProductVariant v = variants.findById(variantId).orElse(null);
        if (v == null || !rules.sellable(v)) {
            throw ApiException.conflict("UNAVAILABLE", "Sản phẩm này hiện không còn được bán.");
        }
        if (v.getStock() <= 0) {
            throw ApiException.conflict("OUT_OF_STOCK", "Sản phẩm này đã hết hàng.");
        }
        upsert(userId, v, Math.min(quantity, v.getStock()));
        return get(userId);
    }

    @Transactional
    public CartResponse remove(Long userId, Long variantId) {
        cart.deleteByUserAndVariants(userId, List.of(variantId));
        return get(userId);
    }

    /** Gọi ngay sau đăng nhập: cộng dồn giỏ tạm vào giỏ tài khoản, không vượt tồn kho. */
    @Transactional
    public CartResponse merge(Long userId, List<CartItemRequest> items) {
        Map<Long, Integer> wanted = aggregateQuantities(items);
        if (!wanted.isEmpty()) {
            variants.findByIdIn(wanted.keySet()).forEach(v -> {
                if (!rules.sellable(v) || v.getStock() <= 0) return;   // bỏ qua mục không còn bán được
                int existing = cart.findByUserIdAndVariantId(userId, v.getId()).map(CartItem::getQuantity).orElse(0);
                int combined = (int) Math.min(999L, (long) existing + wanted.get(v.getId()));
                upsert(userId, v, Math.min(combined, v.getStock()));
            });
        }
        // Đồng bộ lại các mục sẵn có trong giỏ tài khoản nếu tồn kho thực tế đã giảm xuống thấp hơn số lượng cũ
        cart.findByUserIdOrderByIdAsc(userId).forEach(ci -> {
            ProductVariant v = ci.getVariant();
            if (v != null && rules.sellable(v) && v.getStock() > 0 && ci.getQuantity() > v.getStock()) {
                ci.setQuantity(v.getStock());
                ci.setUpdatedAt(java.time.Instant.now());
                cart.save(ci);
            }
        });
        return get(userId);
    }

    private void upsert(Long userId, ProductVariant v, int qty) {
        CartItem ci = cart.findByUserIdAndVariantId(userId, v.getId()).orElseGet(() -> {
            CartItem n = new CartItem();
            n.setUserId(userId);
            n.setVariant(v);
            return n;
        });
        ci.setQuantity(qty);
        ci.setUpdatedAt(java.time.Instant.now());
        cart.save(ci);
    }

    private CartLine line(Long variantId, int qty, ProductVariant v) {
        if (v == null) {   // phiên bản không còn tồn tại: vẫn trả dòng để giao diện hiển thị "không còn bán"
            return new CartLine(variantId, qty, null, null, null, null, null, null, null, null, 0, null, 0, null, false);
        }
        Product p = v.getProduct();
        String image = v.getImageOverrideUrl() != null ? v.getImageOverrideUrl()
                : v.getImageUrl() != null ? v.getImageUrl()
                : p.getImages().isEmpty() ? null : p.getImages().get(0).getUrl();
        boolean promo = v.getPromoPrice() != null && v.getPromoPrice() > 0 && v.getPromoPrice() < v.getPrice();
        return new CartLine(v.getId(), qty, p.getSlug(), p.getName(), VariantAttributeFormatter.format(v),
                v.getColorName(), v.getColorHex(),
                v.getSku(), image, p.getCategory().getSlug(), v.effectivePrice(), promo ? v.getPrice() : null,
                v.getStock(), v.getStatus(), rules.sellable(v) && v.getStock() > 0);
    }

    private static Map<Long, Integer> aggregateQuantities(List<CartItemRequest> items) {
        if (items == null || items.isEmpty()) return Map.of();
        Map<Long, Integer> wanted = new LinkedHashMap<>();
        for (CartItemRequest i : items) {
            if (i == null || i.variantId() == null || i.quantity() == null || i.quantity() <= 0) continue;
            long sum = (long) wanted.getOrDefault(i.variantId(), 0) + i.quantity();
            wanted.put(i.variantId(), (int) Math.min(999L, sum));
        }
        return wanted;
    }
}
