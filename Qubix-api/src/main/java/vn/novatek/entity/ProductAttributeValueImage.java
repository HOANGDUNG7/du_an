package vn.novatek.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "product_attribute_value_images")
@Getter @Setter @NoArgsConstructor
public class ProductAttributeValueImage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "attribute_value_id")
    private ProductAttributeValue attributeValue;
    @Column(nullable = false, length = 300)
    private String url;
    @Column(length = 255)
    private String alt;
    @Column(nullable = false)
    private int sortOrder;
}
