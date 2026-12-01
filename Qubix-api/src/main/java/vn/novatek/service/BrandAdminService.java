package vn.novatek.service;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.common.ApiException;
import vn.novatek.common.Texts;
import vn.novatek.dto.AdminDto.BrandAdmin;
import vn.novatek.dto.AdminDto.BrandRequest;
import vn.novatek.entity.Brand;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.mapper.InventoryMapper;
import vn.novatek.repository.BrandRepository;
import vn.novatek.repository.ProductRepository;

@Service
@RequiredArgsConstructor
public class BrandAdminService {
    private final BrandRepository brands;
    private final ProductRepository products;
    private final FileStorageService files;
    private final InventoryMapper mapper;

    @Transactional(readOnly = true)
    public List<BrandAdmin> list(String q) {
        String n = Texts.normalize(q);
        List<Brand> found = n.isEmpty() ? brands.findAll(org.springframework.data.domain.Sort.by("name"))
                : brands.findByNameSearchContainingOrderByNameAsc(n);
        return found.stream().map(this::toAdmin).toList();
    }

    @Transactional
    public BrandAdmin create(BrandRequest r) {
        checkName(r.name(), null);
        Brand b = new Brand();
        fill(b, r);
        b.setSlug(uniqueSlug(r.name(), null));
        return toAdmin(brands.save(b));
    }

    @Transactional
    public BrandAdmin update(Long id, BrandRequest r) {
        Brand b = find(id);
        checkName(r.name(), id);
        fill(b, r);
        return toAdmin(b);
    }

    /** Không ẩn được thương hiệu khi còn sản phẩm đang bán. */
    @Transactional
    public BrandAdmin setStatus(Long id, CatalogStatus status) {
        if (status == CatalogStatus.DISCONTINUED) {
            throw ApiException.invalid("status", "Thương hiệu chỉ có trạng thái Hiển thị hoặc Ẩn.");
        }
        Brand b = find(id);
        if (status == CatalogStatus.HIDDEN && products.existsByBrandIdAndStatus(id, CatalogStatus.ACTIVE)) {
            throw ApiException.conflict("BRAND_HAS_ACTIVE_PRODUCTS", "Còn sản phẩm đang bán thuộc thương hiệu này nên không thể ẩn.");
        }
        b.setStatus(status);
        return toAdmin(b);
    }

    @Transactional
    public void delete(Long id) {
        Brand b = find(id);
        if (products.existsByBrandId(id)) {
            throw ApiException.conflict("BRAND_IN_USE", "Thương hiệu đã có sản phẩm, chỉ có thể ẩn.");
        }
        files.delete(b.getLogoUrl());
        brands.delete(b);
    }

    @Transactional
    public BrandAdmin uploadLogo(Long id, MultipartFile file) {
        Brand b = find(id);
        String url = files.saveImage(file);
        files.delete(b.getLogoUrl());
        b.setLogoUrl(url);
        return toAdmin(b);
    }

    @Transactional
    public BrandAdmin removeLogo(Long id) {
        Brand b = find(id);
        files.delete(b.getLogoUrl());
        b.setLogoUrl(null);
        return toAdmin(b);
    }

    private void fill(Brand b, BrandRequest r) {
        b.setName(r.name().trim());
        b.setNameSearch(Texts.normalize(r.name()));
        b.setDescription(Texts.blankToNull(r.description()));
    }

    private void checkName(String name, Long selfId) {
        if (brands.existsByNameIgnoreCaseAndIdNot(name.trim(), selfId == null ? -1L : selfId)) {
            throw ApiException.invalid("name", "Tên thương hiệu đã tồn tại.");
        }
    }

    private String uniqueSlug(String name, Long selfId) {
        long self = selfId == null ? -1L : selfId;
        String base = Texts.slugify(name);
        String c = base;
        for (int i = 2; brands.existsBySlugAndIdNot(c, self); i++) c = base + "-" + i;
        return c;
    }

    private Brand find(Long id) {
        return brands.findById(id).orElseThrow(ApiException::notFound);
    }

    private BrandAdmin toAdmin(Brand b) {
        return mapper.toBrandAdmin(b).withCount(products.count((r, q, cb) -> cb.equal(r.get("brand").get("id"), b.getId())));
    }
}
