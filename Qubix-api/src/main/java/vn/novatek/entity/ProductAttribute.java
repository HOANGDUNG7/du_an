package vn.novatek.entity;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "product_attributes",
        uniqueConstraints = @UniqueConstraint(name = "uq_product_attribute_code", columnNames = {"product_id", "code"}))
@Getter @Setter @NoArgsConstructor
public class ProductAttribute {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "product_id")
    private Product product;
    @Column(nullable = false, length = 50)
    private String code;
    @Column(nullable = false, length = 100)
    private String name;
    @Column(name = "display_type", nullable = false, length = 30)
    private String displayType = "select";
    @Column(nullable = false)
    private int sortOrder;
    @OneToMany(mappedBy = "attribute", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC, id ASC")
    private List<ProductAttributeValue> values = new ArrayList<>();
}
