package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.common.Dates;
import vn.novatek.common.PageResponse;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.OrderService;

@RestController
@RequestMapping("/api/admin/orders")
@RequiredArgsConstructor
public class AdminOrderController {
    private final OrderService orders;

    /** group: BANK_AWAITING, REFUND_PENDING, OVERDUE; sort: createdAt (mặc định) hoặc dueAt. */
    @GetMapping
    public PageResponse<AdminOrderItem> list(@RequestParam(required = false) String q,
                                             @RequestParam(required = false) String status,
                                             @RequestParam(required = false) String paymentStatus,
                                             @RequestParam(required = false) String paymentMethod,
                                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                             @RequestParam(required = false) String group,
                                             @RequestParam(defaultValue = "createdAt") String sort,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "10") int size) {
        return orders.list(q, status, paymentStatus, paymentMethod, Dates.startOfDay(from), Dates.endExclusive(to),
                group, sort, page, size);
    }

    @GetMapping("/{id}")
    public AdminOrderDetail detail(@PathVariable Long id) {
        return orders.detail(id);
    }

    @PostMapping("/{id}/transition")
    public AdminOrderDetail transition(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                       @Valid @RequestBody TransitionRequest r) {
        return orders.transition(id, r, admin);
    }

    @PostMapping("/{id}/confirm-payment")
    public AdminOrderDetail confirmPayment(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                           @Valid @RequestBody(required = false) OptionalNoteRequest r) {
        return orders.confirmPayment(id, r == null ? null : r.note(), admin);
    }

    @PostMapping("/{id}/refund/complete")
    public AdminOrderDetail completeRefund(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                           @Valid @RequestBody(required = false) OptionalNoteRequest r) {
        return orders.completeRefund(id, r == null ? null : r.note(), admin);
    }

    @PostMapping("/{id}/notes")
    public AdminOrderDetail addNote(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                    @Valid @RequestBody NoteRequest r) {
        return orders.addNote(id, r.note(), admin);
    }
}
