package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.novatek.dto.VoucherDto.*;
import vn.novatek.service.VoucherService;

@RestController
@RequestMapping("/api/admin/vouchers")
@RequiredArgsConstructor
public class AdminVoucherController {
    private final VoucherService vouchers;

    @GetMapping
    public List<VoucherAdminDto> list(@RequestParam(required = false) String q,
                                      @RequestParam(required = false) String state) {
        return vouchers.adminList(q, state);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VoucherAdminDto create(@Valid @RequestBody VoucherRequest r) {
        return vouchers.create(r);
    }

    @PutMapping("/{id}")
    public VoucherAdminDto update(@PathVariable Long id, @Valid @RequestBody VoucherRequest r) {
        return vouchers.update(id, r);
    }

    @PatchMapping("/{id}/active")
    public VoucherAdminDto setActive(@PathVariable Long id, @Valid @RequestBody VoucherActiveRequest r) {
        return vouchers.setActive(id, r.active());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        vouchers.delete(id);
    }
}
