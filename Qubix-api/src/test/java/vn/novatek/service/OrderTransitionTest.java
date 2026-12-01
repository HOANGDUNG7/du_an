package vn.novatek.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import vn.novatek.enums.OrderStatus;

import static vn.novatek.enums.OrderStatus.*;

/** Kiểm tra bảng chuyển trạng thái đơn hàng (tài liệu yêu cầu mục 4.3) cho mọi cặp (từ, sang). */
class OrderTransitionTest {

    private static final Map<OrderStatus, List<OrderStatus>> EXPECTED = Map.of(
            PENDING_CONFIRMATION, List.of(CONFIRMED, CANCELLED),
            CONFIRMED, List.of(PACKING, CANCELLED),
            PACKING, List.of(SHIPPING, CANCELLED),
            SHIPPING, List.of(COMPLETED),
            COMPLETED, List.of(),
            CANCELLED, List.of());

    @Test
    void moiCapTrangThaiDungVoiBang() {
        for (OrderStatus from : OrderStatus.values()) {
            assertThat(OrderService.allowedFrom(from))
                    .as("từ %s", from)
                    .containsExactlyInAnyOrderElementsOf(EXPECTED.get(from));
        }
    }

    @Test
    void trangThaiCuoiKhongDiTiepDuoc() {
        assertThat(OrderService.allowedFrom(COMPLETED)).isEmpty();
        assertThat(OrderService.allowedFrom(CANCELLED)).isEmpty();
    }

    @Test
    void khongCoBuocLui() {
        assertThat(OrderService.allowedFrom(SHIPPING)).doesNotContain(PENDING_CONFIRMATION, CONFIRMED, PACKING, CANCELLED);
    }
}
