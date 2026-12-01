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
@Table(name = "order_status_history")
@Getter @Setter @NoArgsConstructor
public class OrderStatusHistory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false) private Long orderId;
    @Enumerated(EnumType.STRING) private OrderStatus fromStatus;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private OrderStatus toStatus;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private ActorType actorType;
    private Long actorId;
    @Column(nullable = false) private String actorName;
    private String note;
    @Column(nullable = false) private Instant createdAt = Instant.now();
}
