package vn.novatek.service;

import java.time.Instant;
import java.util.EnumSet;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.entity.Order;
import vn.novatek.enums.OrderStatus;
import vn.novatek.repository.OrderRepository;

/** Mỗi đơn xử lý trong một giao dịch riêng; kiểm tra lại điều kiện sau khi khóa dòng. */
@Service
@RequiredArgsConstructor
public class OverdueOrderService {
    private final OrderRepository orders;
    private final OrderService orderService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean cancelIfStillOverdue(Long id) {
        Order o = orders.findByIdForUpdate(id).orElse(null);
        // Admin có thể vừa xác nhận thanh toán hoặc khách vừa hủy: kiểm tra lại để không hủy nhầm
        if (o == null || !o.prepaidOnlineUnpaid() || o.getPaymentDueAt() == null
                || !o.getPaymentDueAt().isBefore(Instant.now())
                || !EnumSet.of(OrderStatus.PENDING_CONFIRMATION, OrderStatus.CONFIRMED).contains(o.getStatus())) {
            return false;
        }
        orderService.cancelBySystem(o, "Quá hạn thanh toán");
        return true;
    }
}
