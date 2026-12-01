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
import vn.novatek.service.Actor;
import vn.novatek.service.InventoryService;

@RestController
@RequestMapping("/api/admin/inventory")
@RequiredArgsConstructor
public class AdminInventoryController {
    private final InventoryService inventory;

    @GetMapping("/variants")
    public PageResponse<InventoryItem> list(@RequestParam(required = false) String q,
                                            @RequestParam(required = false) String state,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return inventory.list(q, state, page, size);
    }

    @GetMapping("/movements")
    public PageResponse<MovementDto> movements(@RequestParam(required = false) String q,
                                               @RequestParam(required = false) String type,
                                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return inventory.movements(q, type, Dates.startOfDay(from), Dates.endExclusive(to), page, size);
    }

    @PostMapping("/variants/{id}/adjust")
    public InventoryItem adjust(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                @Valid @RequestBody AdjustRequest r) {
        return inventory.adjust(id, r, Actor.of(admin));
    }

    @PostMapping("/variants/{id}/stocktake")
    public InventoryItem stocktake(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id,
                                   @Valid @RequestBody StocktakeRequest r) {
        return inventory.stocktake(id, r, Actor.of(admin));
    }

    @PatchMapping("/variants/{id}/threshold")
    public InventoryItem threshold(@PathVariable Long id, @Valid @RequestBody ThresholdRequest r) {
        return inventory.setThreshold(id, r.threshold());
    }
}
