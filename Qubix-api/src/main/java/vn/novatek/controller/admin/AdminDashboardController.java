package vn.novatek.controller.admin;

import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.common.PageResponse;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.service.DashboardService;
import vn.novatek.service.ReportExportService;
import vn.novatek.service.ReportService;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminDashboardController {
    private final DashboardService dashboard;
    private final ReportService reports;
    private final ReportExportService reportExport;

    /** range: 7d | 30d | 12m */
    @GetMapping("/dashboard")
    public DashboardResponse dashboard(@RequestParam(defaultValue = "30d") String range) {
        return dashboard.dashboard(range);
    }

    @GetMapping("/reports/revenue")
    public List<SeriesPoint> revenue(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                     @RequestParam(required = false) Long categoryId,
                                     @RequestParam(required = false) String paymentMethod,
                                     @RequestParam(defaultValue = "DAY") String group) {
        return reports.revenue(from, to, categoryId, paymentMethod, group);
    }

    @GetMapping("/reports/orders")
    public OrdersReport orders(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) String status,
                               @RequestParam(required = false) String paymentMethod) {
        return reports.orders(from, to, status, paymentMethod);
    }

    @GetMapping("/reports/products")
    public PageResponse<ProductRankRow> products(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                                 @RequestParam(required = false) Long categoryId,
                                                 @RequestParam(required = false) Long brandId,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "10") int size) {
        return reports.products(from, to, categoryId, brandId, page, size);
    }

    @GetMapping("/reports/inventory")
    public PageResponse<InventoryItem> inventory(@RequestParam(required = false) Long categoryId,
                                                 @RequestParam(required = false) Long brandId,
                                                 @RequestParam(required = false) String state,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "10") int size) {
        return reports.inventory(categoryId, brandId, state, page, size);
    }

    @GetMapping("/reports/export")
    public ResponseEntity<byte[]> exportExcel(
            @RequestParam(defaultValue = "revenue") String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) String paymentMethod,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "DAY") String group,
            @RequestParam(required = false) String state) {
        byte[] bytes = reportExport.export(type, from, to, categoryId, brandId, paymentMethod, status, group, state);
        String safeType = type.replaceAll("[^a-zA-Z0-9_-]", "");
        String filename = "qubix-bao-cao-" + safeType + "-" + LocalDate.now() + ".xlsx";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }
}
