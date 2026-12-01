package vn.novatek.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.common.PageResponse;
import vn.novatek.dto.OrderDto.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.OrderService;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {
    private final OrderService orders;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse create(@AuthenticationPrincipal AuthUser u,
                                @Valid @RequestBody CreateOrderRequest r,
                                @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey) {
        return orders.create(u, r, idempotencyKey);
    }

    @GetMapping
    public PageResponse<OrderResponse> list(@AuthenticationPrincipal AuthUser u,
                                            @RequestParam(required = false) String status,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return orders.listMine(u, status, page, size);
    }

    @GetMapping("/{code}")
    public OrderResponse get(@AuthenticationPrincipal AuthUser u, @PathVariable String code) {
        return orders.getMine(u, code);
    }

    @GetMapping("/{code}/payment-status")
    public PaymentStatusResponse paymentStatus(@AuthenticationPrincipal AuthUser u, @PathVariable String code) {
        return orders.paymentStatusMine(u, code);
    }

    @PostMapping("/{code}/cancel")
    public OrderResponse cancel(@AuthenticationPrincipal AuthUser u, @PathVariable String code,
                                @Valid @RequestBody(required = false) CancelRequest r) {
        return orders.cancelMine(u, code, r == null ? null : r.reason());
    }
}
