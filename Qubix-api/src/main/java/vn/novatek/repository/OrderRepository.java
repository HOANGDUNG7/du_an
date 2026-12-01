package vn.novatek.repository;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.novatek.entity.Order;
import vn.novatek.enums.OrderStatus;

public interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {

    Optional<Order> findByCode(String code);

    Optional<Order> findByCodeAndUserId(String code, Long userId);

    /** Khóa dòng đơn: mọi thay đổi trạng thái, thanh toán, hủy đều đi qua các hàm này. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.id = :id")
    Optional<Order> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.code = :code")
    Optional<Order> findByCodeForUpdate(@Param("code") String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.code = :code and o.user.id = :userId")
    Optional<Order> findByCodeAndUserIdForUpdate(@Param("code") String code, @Param("userId") Long userId);

    Page<Order> findByUserId(Long userId, Pageable pageable);

    Page<Order> findByUserIdAndStatus(Long userId, OrderStatus status, Pageable pageable);

    @Query("select o.id from Order o where o.paymentMethod in (vn.novatek.enums.PaymentMethod.BANK_TRANSFER, vn.novatek.enums.PaymentMethod.VNPAY) "
            + "and o.paymentStatus = vn.novatek.enums.PaymentStatus.UNPAID and o.status in :statuses "
            + "and o.paymentDueAt < :now")
    List<Long> findOverdueBankOrderIds(@Param("statuses") Collection<OrderStatus> statuses, @Param("now") Instant now);

    long countByStatus(OrderStatus status);

    long countByStatusIn(Collection<OrderStatus> statuses);

    long countByCreatedAtGreaterThanEqual(Instant from);
}
