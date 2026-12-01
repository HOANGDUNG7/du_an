package vn.novatek.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.dto.CartDto.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.CartService;

@RestController
@RequestMapping("/api/cart")
@RequiredArgsConstructor
public class CartController {
    private final CartService cart;

    /** Công khai: giỏ tạm của khách chưa đăng nhập. */
    @PostMapping("/validate")
    public CartResponse validate(@Valid @RequestBody ValidateRequest r) {
        return cart.validate(r.items());
    }

    @GetMapping
    public CartResponse get(@AuthenticationPrincipal AuthUser u) {
        return cart.get(u.id());
    }

    @PutMapping("/items/{variantId}")
    public CartResponse setQuantity(@AuthenticationPrincipal AuthUser u, @PathVariable Long variantId,
                                    @Valid @RequestBody QuantityRequest r) {
        return cart.setQuantity(u.id(), variantId, r.quantity());
    }

    @DeleteMapping("/items/{variantId}")
    public CartResponse remove(@AuthenticationPrincipal AuthUser u, @PathVariable Long variantId) {
        return cart.remove(u.id(), variantId);
    }

    @PostMapping("/merge")
    public CartResponse merge(@AuthenticationPrincipal AuthUser u, @Valid @RequestBody ValidateRequest r) {
        return cart.merge(u.id(), r.items());
    }
}
