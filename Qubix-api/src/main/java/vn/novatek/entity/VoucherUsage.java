package vn.novatek.entity;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "voucher_usages")
@Getter @Setter @NoArgsConstructor
public class VoucherUsage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long voucherId;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false, unique = true)
    private Long orderId;

    @Column(nullable = false)
    private long discountAmount;

    @Column(nullable = false)
    private boolean restored = false;

    @Column(nullable = false)
    private Instant usedAt;

    private Instant restoredAt;

    @PrePersist
    void prePersist() {
        if (usedAt == null) usedAt = Instant.now();
    }
}
