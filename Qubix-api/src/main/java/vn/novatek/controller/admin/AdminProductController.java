package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.common.PageResponse;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.ProductAdminService;

/** Sản phẩm, ảnh, phiên bản: thêm, sửa, xóa (khu Catalog giống OpenCart). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminProductController {
    private final ProductAdminService products;

    @GetMapping("/products")
    public PageResponse<ProductAdminItem> list(@RequestParam(required = false) String q,
                                               @RequestParam(required = false) Long categoryId,
                                               @RequestParam(required = false) Long brandId,
                                               @RequestParam(required = false) String status,
                                               @RequestParam(required = false) String stock,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "10") int size) {
        return products.list(q, categoryId, brandId, status, stock, page, size);
    }

    @GetMapping("/products/{id}")
    public ProductAdminDetail get(@PathVariable Long id) {
        return products.get(id);
    }

    @PostMapping("/products")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail create(@AuthenticationPrincipal AuthUser admin, @Valid @RequestBody ProductCreateRequest r) {
        return products.create(r, admin);
    }

    @PutMapping("/products/{id}")
    public ProductAdminDetail update(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                     @Valid @RequestBody ProductUpdateRequest r) {
        return products.update(id, r, admin);
    }

    @PatchMapping("/products/{id}/status")
    public ProductAdminDetail status(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                     @Valid @RequestBody StatusRequest r) {
        return products.setStatus(id, r.status(), admin);
    }

    @PostMapping("/products/{id}/attributes")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail createAttribute(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                              @Valid @RequestBody ProductAttributeRequest r) {
        return products.createAttribute(id, r, admin);
    }

    @PutMapping("/products/{id}/attributes/{code}")
    public ProductAdminDetail updateAttribute(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                              @PathVariable String code, @Valid @RequestBody ProductAttributeRequest r) {
        return products.updateAttribute(id, code, r, admin);
    }

    @DeleteMapping("/products/{id}/attributes/{code}")
    public ProductAdminDetail deleteAttribute(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                              @PathVariable String code) {
        return products.deleteAttribute(id, code, admin);
    }

    @PutMapping("/products/{id}/attributes/order")
    public ProductAdminDetail reorderAttributes(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                @Valid @RequestBody ProductAttributeOrderRequest r) {
        return products.reorderAttributes(id, r, admin);
    }

    @PostMapping("/products/{id}/attributes/{code}/values")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail addAttributeValue(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                @PathVariable String code, @Valid @RequestBody AttributeValueRequest r) {
        return products.addAttributeValue(id, code, r, admin);
    }

    @PutMapping("/products/{id}/attributes/{code}/values/{valueId}")
    public ProductAdminDetail updateAttributeValue(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                   @PathVariable String code, @PathVariable Long valueId,
                                                   @Valid @RequestBody AttributeValueRequest r) {
        return products.updateAttributeValue(id, code, valueId, r, admin);
    }

    @DeleteMapping("/products/{id}/attributes/{code}/values/{valueId}")
    public ProductAdminDetail deleteAttributeValue(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                   @PathVariable String code, @PathVariable Long valueId) {
        return products.deleteAttributeValue(id, code, valueId, admin);
    }

    @PutMapping("/products/{id}/attributes/{code}/values/order")
    public ProductAdminDetail reorderAttributeValues(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                      @PathVariable String code, @Valid @RequestBody AttributeValueOrderRequest r) {
        return products.reorderAttributeValues(id, code, r, admin);
    }

    @PostMapping(value = "/products/{id}/attribute-values/{valueId}/images",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail attributeValueImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                  @PathVariable Long valueId, @RequestPart("file") MultipartFile file) {
        return products.uploadAttributeValueImage(id, valueId, file, admin);
    }

    @DeleteMapping("/products/{id}/attribute-values/{valueId}/images/{imageId}")
    public ProductAdminDetail removeAttributeValueImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                        @PathVariable Long valueId, @PathVariable Long imageId) {
        return products.removeAttributeValueImage(id, valueId, imageId, admin);
    }

    @PutMapping("/products/{id}/attribute-values/{valueId}/images/order")
    public ProductAdminDetail reorderAttributeValueImages(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                           @PathVariable Long valueId, @Valid @RequestBody AttributeImageOrderRequest r) {
        return products.reorderAttributeValueImages(id, valueId, r, admin);
    }

    @DeleteMapping("/products/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        products.delete(id);
    }

    // ---------- Ảnh ----------
    @PostMapping(value = "/products/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail addImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                       @RequestPart("file") MultipartFile file,
                                       @RequestParam(required = false) String alt) {
        return products.addImage(id, file, alt, admin);
    }

    @DeleteMapping("/products/{id}/images/{imageId}")
    public ProductAdminDetail deleteImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                          @PathVariable Long imageId) {
        return products.deleteImage(id, imageId, admin);
    }

    @PatchMapping("/products/{id}/images/{imageId}/primary")
    public ProductAdminDetail primaryImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                           @PathVariable Long imageId) {
        return products.setPrimaryImage(id, imageId, admin);
    }

    // ---------- Phiên bản ----------
    @PostMapping("/products/{id}/variants")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail addVariant(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                         @Valid @RequestBody VariantCreateRequest r) {
        return products.addVariant(id, r, admin);
    }

    @PostMapping("/products/{id}/variants/bulk")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail addVariantsBulk(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                              @Valid @RequestBody BulkVariantRequest r) {
        return products.bulkAddVariants(id, r, admin);
    }

    @PutMapping("/variants/{id}")
    public ProductAdminDetail updateVariant(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                            @Valid @RequestBody VariantUpdateRequest r) {
        return products.updateVariant(id, r, admin);
    }

    @PatchMapping("/variants/{id}/status")
    public ProductAdminDetail variantStatus(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                            @Valid @RequestBody StatusRequest r) {
        return products.setVariantStatus(id, r.status(), admin);
    }

    @DeleteMapping("/variants/{id}")
    public ProductAdminDetail deleteVariant(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id) {
        return products.deleteVariant(id, admin);
    }

    @PostMapping(value = "/variants/{id}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProductAdminDetail variantImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                           @RequestPart("file") MultipartFile file) {
        return products.uploadVariantImage(id, file, admin);
    }

    @DeleteMapping("/variants/{id}/image")
    public ProductAdminDetail removeVariantImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id) {
        return products.removeVariantImage(id, admin);
    }

    @PostMapping(value = "/variants/{id}/color-images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ProductAdminDetail variantColorImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                @RequestPart("file") MultipartFile file) {
        return products.uploadVariantColorImage(id, file, admin);
    }

    @DeleteMapping("/variants/{id}/color-images/{imageId}")
    public ProductAdminDetail removeVariantColorImage(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                                      @PathVariable Long imageId) {
        return products.removeVariantColorImage(id, imageId, admin);
    }
}
