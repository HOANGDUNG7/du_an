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
@Table(name = "order_items")
@Getter @Setter @NoArgsConstructor
public class OrderItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "order_id")
    private Order order;
    // Bản sao tại thời điểm đặt: đổi tên hoặc giá về sau không làm đổi đơn cũ
    @Column(nullable = false) private Long variantId;
    @Column(nullable = false) private Long productId;
    private String productSlug;
    private String categorySlug;
    @Column(nullable = false) private String productName;
    @Column(nullable = false, columnDefinition = "TEXT") private String variantName;
    private String colorName;
    @Column(nullable = false) private String sku;
    private String imageUrl;
    @Column(nullable = false) private long unitPrice;
    @Column(nullable = false) private int quantity;
    @Column(nullable = false) private long lineTotal;
}
