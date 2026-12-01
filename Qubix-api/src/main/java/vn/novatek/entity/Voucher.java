package vn.novatek.entity;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import vn.novatek.enums.DiscountType;

@Entity
@Table(name = "vouchers")
@Getter @Setter @NoArgsConstructor
public class Voucher {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 500)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private DiscountType discountType;

    @Column(nullable = false)
    private long discountValue;

    private Long maxDiscountAmount;

    @Column(nullable = false)
    private long minOrderAmount = 0L;

    private Integer usageLimit;

    @Column(nullable = false)
    private int usedCount = 0;

    @Column(nullable = false)
    private int perUserLimit = 1;

    private Instant startsAt;
    private Instant endsAt;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }
}
