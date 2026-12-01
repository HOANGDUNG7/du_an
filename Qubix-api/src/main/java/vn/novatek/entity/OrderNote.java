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
@Table(name = "order_notes")
@Getter @Setter @NoArgsConstructor
public class OrderNote {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false) private Long orderId;
    @Column(nullable = false) private Long adminId;
    @Column(nullable = false) private String adminName;
    @Column(nullable = false, length = 1000) private String content;
    @Column(nullable = false) private Instant createdAt = Instant.now();
}
