package vn.novatek.entity;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "product_attribute_values",
        uniqueConstraints = @UniqueConstraint(name = "uq_product_attribute_value", columnNames = {"attribute_id", "value"}))
@Getter @Setter @NoArgsConstructor
public class ProductAttributeValue {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "attribute_id")
    private ProductAttribute attribute;
    @Column(nullable = false, length = 120)
    private String value;
    @Column(length = 7)
    private String colorHex;
    @Column(nullable = false)
    private int sortOrder;
    @Column(nullable = false)
    private boolean active = true;
    @ManyToMany(mappedBy = "attributeValues")
    @BatchSize(size = 50)
    private List<ProductVariant> variants = new ArrayList<>();
    @OneToMany(mappedBy = "attributeValue", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC, id ASC")
    private List<ProductAttributeValueImage> images = new ArrayList<>();
}
