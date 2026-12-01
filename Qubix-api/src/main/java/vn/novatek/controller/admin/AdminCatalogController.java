package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.service.BrandAdminService;
import vn.novatek.service.CategoryAdminService;

/** Danh mục và thương hiệu (kèm logo): thêm, sửa, ẩn/hiện, xóa. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminCatalogController {
    private final CategoryAdminService categories;
    private final BrandAdminService brands;

    // ---------- Danh mục ----------
    @GetMapping("/categories")
    public List<CategoryAdmin> categoryTree() {
        return categories.tree();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryAdmin createCategory(@Valid @RequestBody CategoryRequest r) {
        return categories.create(r);
    }

    @PutMapping("/categories/{id}")
    public CategoryAdmin updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryRequest r) {
        return categories.update(id, r);
    }

    @PatchMapping("/categories/{id}/status")
    public CategoryAdmin categoryStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest r) {
        return categories.setStatus(id, r.status());
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable Long id) {
        categories.delete(id);
    }

    // ---------- Thương hiệu ----------
    @GetMapping("/brands")
    public List<BrandAdmin> brandList(@RequestParam(required = false) String q) {
        return brands.list(q);
    }

    @PostMapping("/brands")
    @ResponseStatus(HttpStatus.CREATED)
    public BrandAdmin createBrand(@Valid @RequestBody BrandRequest r) {
        return brands.create(r);
    }

    @PutMapping("/brands/{id}")
    public BrandAdmin updateBrand(@PathVariable Long id, @Valid @RequestBody BrandRequest r) {
        return brands.update(id, r);
    }

    @PatchMapping("/brands/{id}/status")
    public BrandAdmin brandStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest r) {
        return brands.setStatus(id, r.status());
    }

    @DeleteMapping("/brands/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBrand(@PathVariable Long id) {
        brands.delete(id);
    }

    @PostMapping(value = "/brands/{id}/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public BrandAdmin uploadLogo(@PathVariable Long id, @RequestPart("file") MultipartFile file) {
        return brands.uploadLogo(id, file);
    }

    @DeleteMapping("/brands/{id}/logo")
    public BrandAdmin removeLogo(@PathVariable Long id) {
        return brands.removeLogo(id);
    }
}
