package vn.novatek.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.VoucherUsage;

public interface VoucherUsageRepository extends JpaRepository<VoucherUsage, Long> {

    long countByVoucherIdAndUserIdAndRestoredFalse(Long voucherId, Long userId);

    Optional<VoucherUsage> findByOrderId(Long orderId);
}
