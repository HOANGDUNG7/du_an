package vn.novatek.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "product_reviews")
@Getter @Setter @NoArgsConstructor
public class ProductReview {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Column(name = "order_item_id", nullable = false, unique = true)
    private Long orderItemId;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "variant_id")
    private Long variantId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "author_name", nullable = false, length = 120)
    private String authorName;

    @Column(name = "variant_name", columnDefinition = "TEXT")
    private String variantName;

    @Column(nullable = false)
    private int rating;

    @Column(length = 1000)
    private String comment;

    @Column(name = "images_json", columnDefinition = "TEXT")
    private String imagesJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public List<String> imageList() {
        if (imagesJson == null || imagesJson.isBlank()) return List.of();
        return Arrays.stream(imagesJson.split("\n"))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    public void setImageList(List<String> urls) {
        if (urls == null || urls.isEmpty()) {
            this.imagesJson = null;
        } else {
            this.imagesJson = String.join("\n", urls.stream()
                    .filter(u -> u != null && !u.isBlank())
                    .map(String::trim)
                    .limit(5)
                    .toList());
        }
    }
}
