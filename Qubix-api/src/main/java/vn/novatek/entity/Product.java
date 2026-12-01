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
@Table(name = "products")
@Getter @Setter @NoArgsConstructor
public class Product {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false) private String name;
    @Column(nullable = false, unique = true) private String slug;
    @Column(columnDefinition = "TEXT")
    private String description;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "category_id")
    private Category category;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "brand_id")
    private Brand brand;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private CatalogStatus status = CatalogStatus.HIDDEN;
    private int sortOrder;
    @Column(name = "pinned_in_menu", nullable = false)
    private boolean pinnedInMenu = false;
    /** Tên đã chuyển chữ thường, bỏ dấu, dùng cho tìm kiếm. */
    @Column(nullable = false)
    private String nameSearch;

    // Cột suy ra từ các phiên bản ACTIVE, cập nhật bởi ProductSyncService
    private Long minPrice;
    private Long minListPrice;
    private boolean inStock;
    private int soldCount;
    private double ratingAvg;
    private int reviewCount;

    @Column(nullable = false) private Instant createdAt;
    @Column(nullable = false) private Instant updatedAt;
    private String updatedByName;

    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC, id ASC") @BatchSize(size = 50)
    private List<ProductImage> images = new ArrayList<>();
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC, id ASC") @BatchSize(size = 50)
    private List<ProductSpec> specs = new ArrayList<>();
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL)
    @OrderBy("id ASC") @BatchSize(size = 50)
    private List<ProductVariant> variants = new ArrayList<>();
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC, id ASC") @BatchSize(size = 50)
    private List<ProductAttribute> attributes = new ArrayList<>();

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }
}
