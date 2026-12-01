package vn.novatek.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "home_layout_modules", uniqueConstraints = @UniqueConstraint(columnNames = "module_key"))
@Getter @Setter @NoArgsConstructor
public class HomeLayoutModule {
    public enum ModuleKey {
        HERO_BANNERS,
        CATEGORY_SHORTCUTS,
        PROMO_POSTS,
        CATEGORY_PRODUCTS,
        FEATURED_SETUPS,
        NEW_PRODUCTS,
        BENEFITS
    }

    public enum Zone { CONTENT_TOP, CONTENT_BOTTOM }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "module_key", nullable = false, length = 40, unique = true)
    private ModuleKey moduleKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private Zone zone;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(nullable = false)
    private boolean active = true;
}
