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
@Table(name = "refunds")
@Getter @Setter @NoArgsConstructor
public class Refund {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true) private Long orderId;
    @Column(nullable = false) private long amount;
    @Column(nullable = false) private String reason;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private RefundStatus status = RefundStatus.PENDING;
    @Column(nullable = false) private Instant createdAt = Instant.now();
    private Long processedBy;
    private String processedByName;
    private Instant processedAt;
    private String note;
}
