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
@Table(name = "payment_events")
@Getter @Setter @NoArgsConstructor
public class PaymentEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false) private Long orderId;
    /** PAID_CONFIRMED, COD_PAID, REFUND_COMPLETED */
    @Column(nullable = false) private String type;
    private String note;
    private Long actorId;
    @Column(nullable = false) private String actorName;
    @Column(nullable = false) private Instant createdAt = Instant.now();
}
