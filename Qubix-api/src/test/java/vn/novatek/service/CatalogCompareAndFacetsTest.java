package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.jpa.domain.Specification;
import vn.novatek.entity.Brand;
import vn.novatek.entity.Category;
import vn.novatek.entity.Product;
import vn.novatek.entity.ProductSpec;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.mapper.ProductMapper;
import vn.novatek.repository.BrandRepository;
import vn.novatek.repository.CategoryRepository;
import vn.novatek.repository.ProductRepository;

@ExtendWith(MockitoExtension.class)
class CatalogCompareAndFacetsTest {

    @Mock private CategoryRepository categoryRepo;
    @Mock private BrandRepository brandRepo;
    @Mock private ProductRepository productRepo;
    @Mock private ProductMapper productMapper;
    @Mock private ProductAttributeService attributeService;

    private CatalogService catalogService;

    @BeforeEach
    void setUp() {
        catalogService = new CatalogService(categoryRepo, brandRepo, productRepo, productMapper, attributeService);
    }

    private static Product sampleProduct(Long id, String slug, String name, Map<String, String> specsMap) {
        Category cat = new Category();
        cat.setId(1L);
        cat.setName("Laptop");
        cat.setSlug("laptop");
        cat.setStatus(CatalogStatus.ACTIVE);

        Brand brand = new Brand();
        brand.setId(2L);
        brand.setName("Qubix");
        brand.setSlug("qubix");
        brand.setStatus(CatalogStatus.ACTIVE);

        Product p = new Product();
        p.setId(id);
        p.setSlug(slug);
        p.setName(name);
        p.setCategory(cat);
        p.setBrand(brand);
        p.setStatus(CatalogStatus.ACTIVE);
        p.setMinPrice(20_000_000L);
        p.setInStock(true);

        int order = 0;
        for (var e : specsMap.entrySet()) {
            ProductSpec s = new ProductSpec();
            s.setProduct(p);
            s.setSpecName(e.getKey());
            s.setSpecValue(e.getValue());
            s.setSortOrder(order++);
            p.getSpecs().add(s);
        }
        return p;
    }

    @Test
    void extractsAndDeduplicatesDynamicFacetsPerCategoryAndParsesMultiSpecFilters() {
        Product p1 = sampleProduct(1L, "lap-1", "Laptop 1", Map.of(
                "Màu vỏ", "Bạc",
                "RAM", "16 GB DDR5",
                "CPU", "Intel Core i7-13700H",
                "Ổ cứng", "512 GB NVMe"));
        Product p2 = sampleProduct(2L, "lap-2", "Laptop 2", Map.of(
                "RAM", "16GB",
                "CPU", "Core i7-13620H",
                "Ổ cứng", "512GB SSD"));
        Product p3 = sampleProduct(3L, "lap-3", "Laptop 3", Map.of(
                "RAM", "32GB LPDDR5X",
                "CPU", "Apple M3 Pro",
                "Ổ cứng", "1 TB NVMe"));

        when(productRepo.findAll(any(Specification.class))).thenReturn(List.of(p1, p2, p3));

        var facets = catalogService.facets("laptop");
        assertEquals(4, facets.size());
        // CPU -> RAM -> Ổ cứng đứng trước Màu vỏ, đồng thời gộp sạch "16 GB DDR5" & "16GB" -> "16GB"
        assertEquals("CPU", facets.get(0).name());
        assertEquals(List.of("Apple M3 Pro", "Core i7"), facets.get(0).values());
        assertEquals("RAM", facets.get(1).name());
        assertEquals(List.of("16GB", "32GB"), facets.get(1).values());
        assertEquals("Ổ cứng", facets.get(2).name());
        assertEquals(List.of("1TB", "512GB"), facets.get(2).values());

        Map<String, List<String>> parsed = CatalogService.parseSpecFilters(
                List.of("RAM:16GB", "RAM:32GB", "CPU:Core i7", "invalid-no-colon", ":empty"));
        assertEquals(List.of("16GB", "32GB"), parsed.get("RAM"));
        assertEquals(List.of("Core i7"), parsed.get("CPU"));
        assertEquals(2, parsed.size());
    }

    @Test
    void facetsReturnsEmptyWhenNoCategoryAndFiltersOutNoisySubSpecs() {
        // Trang "Tất cả sản phẩm" (category = null/blank) không hiển thị bộ lọc thông số riêng của Laptop
        assertTrue(catalogService.facets(null).isEmpty());
        assertTrue(catalogService.facets("   ").isEmpty());

        Product p = sampleProduct(10L, "lap-ai", "Laptop AI", Map.of(
                "loại cpu", "Intel Core Ultra 7 255HX",
                "Chip AI", "NPU 45 TOPS",
                "Loại RAM", "DDR5 5600MHz",
                "Số khe ram", "2 khe",
                "Dung lượng ram", "32 GB DDR5",
                "Ổ cứng", "1 TB SSD",
                "Card đồ họa", "RTX 5060",
                "Màn hình", "16 inch 2K+"));
        when(productRepo.findAll(any(Specification.class))).thenReturn(List.of(p));

        var facets = catalogService.facets("laptop");
        assertEquals(5, facets.size());
        assertEquals(List.of("Loại CPU", "Dung lượng RAM", "Ổ cứng", "Card đồ họa", "Màn hình"),
                facets.stream().map(f -> f.name()).toList());
    }

    @Test
    void compareByIdsCapsAtThreeAndPreservesOrderInSingleQuery() {
        Product p1 = sampleProduct(1L, "lap-1", "Laptop 1", Map.of("CPU", "Core i5"));
        Product p2 = sampleProduct(2L, "lap-2", "Laptop 2", Map.of("CPU", "Core i7"));
        when(productRepo.findAll(any(Specification.class))).thenReturn(List.of(p2, p1));
        when(productMapper.toDetails(any())).thenReturn(List.of());
        when(productMapper.toSpec(any())).thenAnswer(inv -> {
            ProductSpec s = inv.getArgument(0);
            return new vn.novatek.dto.CatalogDto.SpecDto(s.getSpecName(), s.getSpecValue());
        });
        when(attributeService.toDtos(any(), any())).thenReturn(List.of());

        var result = catalogService.compareByIds(List.of(1L, 999L, 2L, 4L));
        assertEquals(2, result.size());
        assertEquals(1L, result.get(0).id());
        assertEquals(2L, result.get(1).id());
    }

    @Test
    void compareCapsAtThreeProductsAndGracefullySkipsHiddenOrMissingSlugs() {
        Product p1 = sampleProduct(1L, "lap-1", "Laptop 1", Map.of("CPU", "Core i5"));
        Product p2 = sampleProduct(2L, "lap-2", "Laptop 2", Map.of("CPU", "Core i7"));

        when(productRepo.findOne(any(Specification.class)))
                .thenReturn(Optional.of(p1))
                .thenReturn(Optional.empty()) // sản phẩm đã ẩn/không tồn tại
                .thenReturn(Optional.of(p2));
        when(productMapper.toDetails(any())).thenReturn(List.of());
        when(productMapper.toSpec(any())).thenAnswer(inv -> {
            ProductSpec s = inv.getArgument(0);
            return new vn.novatek.dto.CatalogDto.SpecDto(s.getSpecName(), s.getSpecValue());
        });
        when(attributeService.toDtos(any(), any())).thenReturn(List.of());

        var result = catalogService.compare(List.of("lap-1", "hidden-slug", "lap-2", "fourth-ignored"));
        assertEquals(2, result.size());
        assertEquals("lap-1", result.get(0).slug());
        assertEquals("lap-2", result.get(1).slug());
    }

    @Test
    void facetsTailorsQuickFiltersPerCategoryGroupForKeyboardMouseAndAccessory() {
        Product kb = sampleProduct(30L, "aula-f75", "Bàn phím cơ AULA F75", Map.of(
                "Layout", "75%",
                "Kết nối", "3 mode",
                "hot-swap", "Có (5-pin)",
                "Đèn nền", "RGB",
                "CPU", "Không liên quan"));
        when(productRepo.findAll(any(Specification.class))).thenReturn(List.of(kb));

        var kbFacets = catalogService.facets("ban-phim-co");
        assertEquals(List.of("Layout", "Kết nối", "Hot-swap", "Đèn nền"),
                kbFacets.stream().map(f -> f.name()).toList());

        Product mouse = sampleProduct(31L, "logitech-g-pro", "Chuột Logitech G Pro", Map.of(
                "Kết nối", "Không dây 2.4GHz",
                "Cảm biến", "HERO 2",
                "Trọng lượng", "60 g",
                "Layout", "Không liên quan"));
        when(productRepo.findAll(any(Specification.class))).thenReturn(List.of(mouse));

        var mouseFacets = catalogService.facets("chuot-gaming");
        assertEquals(List.of("Kết nối", "Cảm biến", "Trọng lượng"),
                mouseFacets.stream().map(f -> f.name()).toList());
    }
}
