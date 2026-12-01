package vn.novatek.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import vn.novatek.enums.*;

@Entity
@Table(name = "orders")
@Getter @Setter @NoArgsConstructor
public class Order {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true) private String code;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false) private String recipientName;
    @Column(nullable = false) private String recipientPhone;
    @Column(nullable = false) private String province;
    @Column(nullable = false) private String district = "";
    @Column(nullable = false) private String ward;
    @Column(nullable = false) private String addressLine;
    private String customerNote;

    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private PaymentMethod paymentMethod;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private PaymentStatus paymentStatus = PaymentStatus.UNPAID;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private OrderStatus status = OrderStatus.PENDING_CONFIRMATION;

    private long goodsAmount;
    @Column(length = 40) private String voucherCode;
    private long discountAmount;
    private long shippingFee;
    private long totalAmount;

    private String carrier;
    private String trackingCode;
    private String cancelReason;
    /** Cờ bảo đảm hoàn kho đúng một lần. */
    private boolean stockRestored;
    /** Chỉ đơn chuyển khoản: createdAt cộng hạn thanh toán, lưu cố định lúc tạo đơn. */
    private Instant paymentDueAt;

    @Column(nullable = false) private Instant createdAt;
    private Instant completedAt;
    @Column(nullable = false) private Instant updatedAt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC") @BatchSize(size = 50)
    private List<OrderItem> items = new ArrayList<>();

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() { updatedAt = Instant.now(); }

    public void addItem(OrderItem item) {
        item.setOrder(this);
        items.add(item);
    }

    public boolean bankTransferUnpaid() {
        return paymentMethod == PaymentMethod.BANK_TRANSFER && paymentStatus == PaymentStatus.UNPAID;
    }

    public boolean prepaidOnlineUnpaid() {
        return (paymentMethod == PaymentMethod.BANK_TRANSFER || paymentMethod == PaymentMethod.VNPAY)
                && paymentStatus == PaymentStatus.UNPAID;
    }
}
