package vn.novatek.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "home_content_items")
@Getter @Setter @NoArgsConstructor
public class HomeContentItem {
    public enum Type { SHORTCUT, HERO, PROMO }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private Type type;
    @Column(nullable = false, length = 120)
    private String title;
    @Column(length = 200)
    private String subtitle;
    @Column(length = 200)
    private String meta;
    @Column(length = 500)
    private String description;
    @Column(length = 500)
    private String imageUrl;
    @Column(length = 500)
    private String targetUrl;
    @Column(length = 40)
    private String artKind;
    @Column(length = 20)
    private String backgroundColor;
    private Integer bannerWidth;
    private Integer bannerHeight;
    @Column(nullable = false)
    private int sortOrder;
    @Column(nullable = false)
    private boolean active = true;
}
