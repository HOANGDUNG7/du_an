package vn.novatek.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.Texts;
import vn.novatek.dto.AdminDto.CategoryAdmin;
import vn.novatek.dto.AdminDto.CategoryRequest;
import vn.novatek.entity.Category;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.repository.CategoryRepository;
import vn.novatek.repository.ProductRepository;

@Service
@RequiredArgsConstructor
public class CategoryAdminService {
    private final CategoryRepository categories;
    private final ProductRepository products;

    @Transactional(readOnly = true)
    public List<CategoryAdmin> tree() {
        List<Category> all = categories.findAllByOrderBySortOrderAscIdAsc();
        Map<Long, List<Category>> kids = new LinkedHashMap<>();
        for (Category c : all) {
            if (c.parentId() != null) kids.computeIfAbsent(c.parentId(), k -> new ArrayList<>()).add(c);
        }
        List<CategoryAdmin> out = new ArrayList<>();
        for (Category c : all) {
            if (c.parentId() != null) continue;
            List<CategoryAdmin> ch = kids.getOrDefault(c.getId(), List.of()).stream()
                    .map(k -> toAdmin(k, products.countByCategoryId(k.getId()), null)).toList();
            out.add(toAdmin(c, products.countInBranch(c.getId()), ch));
        }
        return out;
    }

    @Transactional
    public CategoryAdmin create(CategoryRequest r) {
        Category parent = resolveParent(r.parentId(), null);
        checkName(r.name(), parent == null ? null : parent.getId(), null);
        Category c = new Category();
        c.setParent(parent);
        apply(c, r);
        c.setSlug(resolveSlug(r.slug(), r.name(), null));
        return toAdmin(categories.save(c), 0, null);
    }

    @Transactional
    public CategoryAdmin update(Long id, CategoryRequest r) {
        Category c = categories.findById(id).orElseThrow(ApiException::notFound);
        Category parent = resolveParent(r.parentId(), id);
        checkName(r.name(), parent == null ? null : parent.getId(), id);
        c.setParent(parent);
        apply(c, r);
        if (r.slug() != null && !r.slug().isBlank()) c.setSlug(resolveSlug(r.slug(), r.name(), id));
        return toAdmin(c, products.countInBranch(id), null);
    }

    @Transactional
    public CategoryAdmin setStatus(Long id, CatalogStatus status) {
        if (status == CatalogStatus.DISCONTINUED) {
            throw ApiException.invalid("status", "Danh mục chỉ có trạng thái Hiển thị hoặc Ẩn.");
        }
        Category c = categories.findById(id).orElseThrow(ApiException::notFound);
        c.setStatus(status);   // ẩn danh mục cha thì danh mục con và sản phẩm trong nhánh không hiển thị (xử lý lúc truy vấn)
        return toAdmin(c, products.countInBranch(id), null);
    }

    @Transactional
    public void delete(Long id) {
        Category c = categories.findById(id).orElseThrow(ApiException::notFound);
        if (categories.existsByParentId(id) || products.countByCategoryId(id) > 0) {
            throw ApiException.conflict("CATEGORY_IN_USE", "Danh mục còn danh mục con hoặc sản phẩm, chỉ có thể ẩn.");
        }
        categories.delete(c);
    }

    // ---------- helpers ----------
    private void apply(Category c, CategoryRequest r) {
        c.setName(r.name().trim());
        c.setDescription(Texts.blankToNull(r.description()));
        c.setSortOrder(r.sortOrder() == null ? c.getSortOrder() : r.sortOrder());
    }

    /** Tối đa 2 cấp: cha phải là danh mục gốc; danh mục đang có con không được làm con của danh mục khác. */
    private Category resolveParent(Long parentId, Long selfId) {
        if (parentId == null) return null;
        Category p = categories.findById(parentId)
                .orElseThrow(() -> ApiException.invalid("parentId", "Danh mục cha không tồn tại."));
        if (selfId != null && p.getId().equals(selfId)) {
            throw ApiException.invalid("parentId", "Không thể chọn chính danh mục này làm danh mục cha.");
        }
        if (p.getParent() != null) {
            throw ApiException.invalid("parentId", "Chỉ hỗ trợ tối đa 2 cấp danh mục.");
        }
        if (selfId != null && categories.existsByParentId(selfId)) {
            throw ApiException.invalid("parentId", "Danh mục đang có danh mục con nên không thể trở thành danh mục con.");
        }
        return p;
    }

    private void checkName(String name, Long parentId, Long selfId) {
        List<Category> siblings = parentId == null ? categories.findByParentIsNull() : categories.findByParentId(parentId);
        boolean dup = siblings.stream().anyMatch(s -> !s.getId().equals(selfId) && s.getName().equalsIgnoreCase(name.trim()));
        if (dup) throw ApiException.invalid("name", "Tên danh mục đã tồn tại trong cùng danh mục cha.");
    }

    private String resolveSlug(String requested, String name, Long selfId) {
        long self = selfId == null ? -1L : selfId;
        if (requested != null && !requested.isBlank()) {
            String s = Texts.slugify(requested);
            if (categories.existsBySlugAndIdNot(s, self)) throw ApiException.invalid("slug", "Slug đã tồn tại.");
            return s;
        }
        String base = Texts.slugify(name);
        String candidate = base;
        for (int i = 2; categories.existsBySlugAndIdNot(candidate, self); i++) candidate = base + "-" + i;
        return candidate;
    }

    private CategoryAdmin toAdmin(Category c, long count, List<CategoryAdmin> children) {
        return new CategoryAdmin(c.getId(), c.getName(), c.getSlug(), c.getDescription(), c.parentId(),
                c.getStatus(), c.getSortOrder(), count, children);
    }
}
