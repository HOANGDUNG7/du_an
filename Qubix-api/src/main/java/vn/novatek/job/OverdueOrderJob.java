package vn.novatek.job;

import java.time.Instant;
import java.util.EnumSet;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.novatek.enums.OrderStatus;
import vn.novatek.repository.OrderRepository;
import vn.novatek.service.OverdueOrderService;

/** Tự động hủy đơn chuyển khoản chưa thanh toán sau hạn (mức "Nên có" trong tài liệu yêu cầu). */
@Slf4j
@Component
@RequiredArgsConstructor
public class OverdueOrderJob {
    private final OrderRepository orders;
    private final OverdueOrderService service;

    @Scheduled(fixedDelayString = "PT1M", initialDelayString = "PT30S")
    public void run() {
        var ids = orders.findOverdueBankOrderIds(
                EnumSet.of(OrderStatus.PENDING_CONFIRMATION, OrderStatus.CONFIRMED), Instant.now());
        int done = 0;
        for (Long id : ids) {
            try {
                if (service.cancelIfStillOverdue(id)) done++;
            } catch (Exception e) {
                log.warn("Không hủy được đơn quá hạn id={}", id, e);
            }
        }
        if (done > 0) log.info("Đã tự động hủy {} đơn quá hạn thanh toán", done);
    }
}
