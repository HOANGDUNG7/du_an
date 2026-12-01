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
@Table(name = "stock_movements")
@Getter @Setter @NoArgsConstructor
public class StockMovement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "variant_id")
    private ProductVariant variant;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private MovementType type;
    private int qtyBefore;
    private int qtyChange;
    private int qtyAfter;
    private Long orderId;
    private String orderCode;
    private Long actorId;
    /** Tên người thực hiện; "Hệ thống" khi do tác vụ tự động. */
    @Column(nullable = false) private String actorName;
    @Column(nullable = false) private String reason;
    @Column(nullable = false) private Instant createdAt = Instant.now();
}
