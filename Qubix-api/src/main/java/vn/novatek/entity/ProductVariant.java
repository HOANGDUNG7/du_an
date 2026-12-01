package vn.novatek.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import vn.novatek.enums.*;

@Entity
@Table(name = "product_variants",
        uniqueConstraints = @UniqueConstraint(name = "uq_variant_attribute_combo",
                columnNames = {"product_id", "attribute_combination_key"}))
@Getter @Setter @NoArgsConstructor
public class ProductVariant {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "product_id")
    private Product product;
    @Column(nullable = false, unique = true) private String sku;
    @Column(nullable = false) private String name;
    private String colorName;
    private String colorHex;
    @Column(name = "image_override_url", length = 300)
    private String imageOverrideUrl;
    @Column(name = "attribute_combination_key", nullable = false, length = 64)
    private String attributeCombinationKey;
    @Column(nullable = false) private long price;
    private Long promoPrice;
    @Column(nullable = false) private int stock;
    @ManyToMany
    @JoinTable(name = "product_variant_attribute_values",
            joinColumns = @JoinColumn(name = "variant_id"),
            inverseJoinColumns = @JoinColumn(name = "attribute_value_id"))
    @OrderBy("sortOrder ASC, id ASC")
    @BatchSize(size = 50)
    private List<ProductAttributeValue> attributeValues = new ArrayList<>();
    /** null: dùng ngưỡng mặc định trong cấu hình. */
    private Integer lowStockThreshold;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private CatalogStatus status = CatalogStatus.ACTIVE;
    @Column(nullable = false) private Instant updatedAt;
    private String updatedByName;

    @PrePersist @PreUpdate
    void touch() {
        updatedAt = Instant.now();
        String key = calculateAttributeCombinationKey();
        if (key != null) attributeCombinationKey = key;
    }

    @Transient
    public String getImageUrl() {
        if (imageOverrideUrl != null) return imageOverrideUrl;
        return attributeValues.stream()
                .filter(value -> value.getAttribute() != null
                        && ("color".equalsIgnoreCase(value.getAttribute().getCode())
                        || "mau_sac".equalsIgnoreCase(value.getAttribute().getCode())
                        || "mau".equalsIgnoreCase(value.getAttribute().getCode())
                        || "color".equalsIgnoreCase(value.getAttribute().getDisplayType())
                        || "image".equalsIgnoreCase(value.getAttribute().getDisplayType())
                        || "swatch".equalsIgnoreCase(value.getAttribute().getDisplayType())))
                .flatMap(value -> value.getImages().stream())
                .sorted(java.util.Comparator.comparingInt(ProductAttributeValueImage::getSortOrder)
                        .thenComparing(ProductAttributeValueImage::getId,
                                java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                .map(ProductAttributeValueImage::getUrl)
                .findFirst()
                .orElse(null);
    }

    public String calculateAttributeCombinationKey() {
        if (attributeValues.stream().anyMatch(value -> value.getId() == null)) return null;
        String canonical = "[" + attributeValues.stream().map(ProductAttributeValue::getId)
                .sorted().map(String::valueOf).collect(Collectors.joining(",")) + "]";
        try {
            byte[] digest = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(canonical.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest).toLowerCase(Locale.ROOT);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public void refreshAttributeCombinationKey() {
        String key = calculateAttributeCombinationKey();
        if (key == null) throw new IllegalStateException("Attribute values must be persisted before the variant.");
        attributeCombinationKey = key;
    }

    public Long validSalePrice() {
        return promoPrice != null && promoPrice > 0 && promoPrice < price ? promoPrice : null;
    }

    public long effectivePrice() {
        Long sale = validSalePrice();
        return sale != null ? sale : price;
    }
}
