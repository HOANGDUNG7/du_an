package vn.novatek.controller;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.dto.VoucherDto.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.VoucherService;

@RestController
@RequestMapping("/api/vouchers")
@RequiredArgsConstructor
public class VoucherController {
    private final VoucherService vouchers;

    @GetMapping("/available")
    public List<PublicVoucherDto> available(@AuthenticationPrincipal AuthUser u) {
        return vouchers.publicAvailable(u == null ? null : u.id());
    }

    @PostMapping("/preview")
    public VoucherPreviewResponse preview(@AuthenticationPrincipal AuthUser u,
                                          @Valid @RequestBody VoucherPreviewRequest r) {
        return vouchers.preview(u == null ? null : u.id(), r.code(), r.subtotal());
    }
}
