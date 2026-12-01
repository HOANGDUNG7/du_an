package vn.novatek.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.PageResponse;
import vn.novatek.common.Texts;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.entity.ProductVariant;
import vn.novatek.entity.StockMovement;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.enums.MovementType;
import vn.novatek.mapper.InventoryMapper;
import vn.novatek.repository.ProductVariantRepository;
import vn.novatek.repository.StockMovementRepository;

/**
 * Cửa duy nhất để thay đổi tồn kho: mọi thay đổi (đặt hàng, hủy đơn, điều chỉnh, kiểm kê)
 * đều đi qua {@link #change}, nên luôn ghi lịch sử và không thể để tồn kho âm.
 */
@Service
@RequiredArgsConstructor
public class InventoryService {
    private final StockMovementRepository movements;
    private final ProductVariantRepository variants;
    private final ProductSyncService sync;
    private final InventoryMapper mapper;
    private final AppProperties props;

    /** Gọi trong giao dịch; variant phải đã được khóa PESSIMISTIC_WRITE. */
    public void change(ProductVariant v, int delta, MovementType type, Long orderId, String orderCode,
                       Actor actor, String reason) {
        int after = v.getStock() + delta;
        if (after < 0) {
            throw ApiException.conflict("INSUFFICIENT_STOCK", "Không đủ tồn kho cho SKU " + v.getSku() + ".");
        }
        StockMovement m = new StockMovement();
        m.setVariant(v);
        m.setType(type);
        m.setQtyBefore(v.getStock());
        m.setQtyChange(delta);
        m.setQtyAfter(after);
        m.setOrderId(orderId);
        m.setOrderCode(orderCode);
        m.setActorId(actor.id());
        m.setActorName(actor.name());
        m.setReason(reason);
        movements.save(m);
        v.setStock(after);     // ghi khi commit; CHECK (stock >= 0) trong CSDL là lớp bảo vệ cuối
        sync.refresh(v.getProduct());
    }

    public void recordInit(ProductVariant v, Actor actor) {
        StockMovement m = new StockMovement();
        m.setVariant(v);
        m.setType(MovementType.INIT);
        m.setQtyBefore(0);
        m.setQtyChange(v.getStock());
        m.setQtyAfter(v.getStock());
        m.setActorId(actor.id());
        m.setActorName(actor.name());
        m.setReason("Tồn kho ban đầu");
        movements.save(m);
    }

    // ---------- Quản trị ----------
    @Transactional(readOnly = true)
    public PageResponse<InventoryItem> list(String q, String state, int page, int size) {
        String st = state == null || state.isBlank() ? "ALL" : state.toUpperCase();
        if (!Set.of("ALL", "LOW", "OUT").contains(st)) throw ApiException.badRequest("Bộ lọc tồn kho không hợp lệ.");
        Page<ProductVariant> res = variants.searchInventory(Texts.likeContains(q), Texts.likeContains(Texts.normalize(q)),
                st, props.defaultLowStockThreshold(),
                Texts.page(page, size, Sort.by(Sort.Direction.ASC, "stock").and(Sort.by("id"))));
        return PageResponse.of(res, this::toItem);
    }

    @Transactional(readOnly = true)
    public PageResponse<MovementDto> movements(String q, String type, Instant from, Instant to, int page, int size) {
        MovementType t = null;
        if (type != null && !type.isBlank()) {
            try {
                t = MovementType.valueOf(type.toUpperCase());
            } catch (IllegalArgumentException e) {
                throw ApiException.badRequest("Loại biến động không hợp lệ.");
            }
        }
        Instant f = from == null ? Instant.EPOCH : from;
        Instant e = to == null ? Instant.now().plus(36500, ChronoUnit.DAYS) : to;
        return PageResponse.of(movements.search(Texts.likeContains(q), t, f, e,
                Texts.page(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"))), mapper::toDto);
    }

    @Transactional
    public InventoryItem adjust(Long variantId, AdjustRequest r, Actor actor) {
        if (r.delta() == 0) throw ApiException.invalid("delta", "Số lượng thay đổi phải khác 0.");
        String reason = switch (r.reason()) {
            case RESTOCK -> "Nhập hàng";
            case DAMAGED -> "Hàng hỏng";
            case OTHER -> "Khác";
        };
        String desc = Texts.blankToNull(r.description());
        if (r.reason() == AdjustReason.OTHER && desc == null) {
            throw ApiException.invalid("description", "Vui lòng mô tả lý do.");
        }
        ProductVariant v = lock(variantId);
        if (v.getStock() + r.delta() < 0) {
            throw ApiException.invalid("delta", "Tồn kho không được âm (hiện có " + v.getStock() + ").");
        }
        change(v, r.delta(), MovementType.ADJUST, null, null, actor, desc == null ? reason : reason + ": " + desc);
        return toItem(v);
    }

    /** Chênh lệch tính tại thời điểm lưu, trong cùng giao dịch với khóa dòng. */
    @Transactional
    public InventoryItem stocktake(Long variantId, StocktakeRequest r, Actor actor) {
        if (r == null || r.countedQuantity() == null || r.countedQuantity() < 0) {
            throw ApiException.invalid("countedQuantity", "Số lượng đếm được không được âm.");
        }
        String note = Texts.blankToNull(r.note());
        if (note == null) {
            throw ApiException.invalid("note", "Kiểm kê bắt buộc nhập ghi chú.");
        }
        ProductVariant v = lock(variantId);
        int diff = r.countedQuantity() - v.getStock();
        change(v, diff, MovementType.COUNT, null, null, actor,
                "Đếm được " + r.countedQuantity() + ". " + note);
        return toItem(v);
    }

    @Transactional
    public InventoryItem setThreshold(Long variantId, int threshold) {
        ProductVariant v = variants.findById(variantId).orElseThrow(ApiException::notFound);
        v.setLowStockThreshold(threshold);
        return toItem(v);
    }

    public int effectiveThreshold(ProductVariant v) {
        return v.getLowStockThreshold() != null ? v.getLowStockThreshold() : props.defaultLowStockThreshold();
    }

    /** OK, LOW, OUT hoặc INACTIVE (phiên bản không còn bán). */
    public String state(ProductVariant v) {
        if (v.getStatus() != CatalogStatus.ACTIVE) return "INACTIVE";
        if (v.getStock() == 0) return "OUT";
        return v.getStock() <= effectiveThreshold(v) ? "LOW" : "OK";
    }

    public InventoryItem toItem(ProductVariant v) {
        return new InventoryItem(v.getId(), v.getSku(), v.getProduct().getName(), v.getName(), v.getColorName(),
                v.getStock(), effectiveThreshold(v), v.getStatus(), state(v));
    }

    private ProductVariant lock(Long id) {
        return variants.lockAllByIdIn(java.util.List.of(id)).stream().findFirst().orElseThrow(ApiException::notFound);
    }
}
