package vn.novatek.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import vn.novatek.common.PageResponse;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.enums.CatalogStatus;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.event.OrderCancelledEvent;
import vn.novatek.event.OrderPaymentConfirmedEvent;
import vn.novatek.event.OrderPlacedEvent;

@ExtendWith(MockitoExtension.class)
class ReportExportAndMailTest {

    @Mock private ReportService reportService;
    @Mock private ObjectProvider<JavaMailSender> mailSenderProvider;
    @Mock private SettingsService settingsService;

    private ReportExportService exportService;
    private MailService mailService;

    @BeforeEach
    void setUp() {
        exportService = new ReportExportService(reportService);
        AppProperties props = new AppProperties(
                30_000L, 500_000L, 24, 3, 5, 8, 5, 15, 30,
                "http://localhost:5173", "./uploads",
                new AppProperties.Jwt("a".repeat(40), 120),
                new AppProperties.Mail(false, "no-reply@qubix.vn"),
                new AppProperties.Cors(List.of()),
                new AppProperties.Seed("admin@qubix.vn", "", false),
                new AppProperties.Store("Qubix", "1900 0000", "cskh@qubix.vn", "HCM", "VCB", "0123", "QUBIX"));
        mailService = new MailService(mailSenderProvider, props, settingsService);
    }

    @Test
    void exportsValidXlsxWorkbookForRevenueAndInventoryReports() throws Exception {
        LocalDate from = LocalDate.of(2026, 11, 1);
        LocalDate to = LocalDate.of(2026, 11, 27);
        when(reportService.revenue(from, to, null, null, "DAY")).thenReturn(List.of(
                new SeriesPoint("2026-11-25", 15_000_000L, 2),
                new SeriesPoint("2026-11-26", 20_000_000L, 3)));

        byte[] revBytes = exportService.export("revenue", from, to, null, null, null, null, "DAY", null);
        assertTrue(revBytes.length > 0);
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(revBytes))) {
            var sheet = wb.getSheet("Doanh thu");
            assertNotNull(sheet);
            assertEquals("2026-11-25", sheet.getRow(4).getCell(0).getStringCellValue());
            assertEquals(15_000_000.0, sheet.getRow(4).getCell(2).getNumericCellValue());
            // Dòng tổng cộng: 2 + 3 = 5 đơn, 35.000.000đ
            assertEquals("TỔNG CỘNG", sheet.getRow(6).getCell(0).getStringCellValue());
            assertEquals(5.0, sheet.getRow(6).getCell(1).getNumericCellValue());
            assertEquals(35_000_000.0, sheet.getRow(6).getCell(2).getNumericCellValue());
        }

        when(reportService.inventory(null, null, null, 0, 100)).thenReturn(new PageResponse<>(
                List.of(new InventoryItem(1L, "LAP-01", "Laptop Qubix", "16GB", "Bạc", 4, 5, CatalogStatus.ACTIVE, "LOW")),
                1, 1, 0, 100));
        byte[] invBytes = exportService.export("inventory", null, null, null, null, null, null, "DAY", null);
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(invBytes))) {
            var sheet = wb.getSheet("Tồn kho SKU");
            assertNotNull(sheet);
            assertEquals("LAP-01", sheet.getRow(4).getCell(0).getStringCellValue());
        }
    }

    @Test
    void buildsQubixBrandedHtmlAndHandlesAsyncOrderLifecycleEventsSafely() {
        when(settingsService.get()).thenReturn(new StoreSettings(
                "Qubix", null, "1900 8888", "cskh@qubix.vn", "HCM", "VCB", "001122", "QUBIX",
                30_000L, 500_000L, 24));
        when(settingsService.storeName()).thenReturn("Qubix");

        String html = mailService.buildQubixHtml("Xác nhận đơn", "THÀNH CÔNG", "#059669", "<p>Nội dung</p>");
        assertTrue(html.contains("QUBIX"));
        assertTrue(html.contains("1900 8888"));
        assertTrue(html.contains("cskh@qubix.vn"));

        assertDoesNotThrow(() -> mailService.onOrderPlaced(new OrderPlacedEvent(
                "k@qubix.vn", "Minh", "QBX-1", 10_000_000L, PaymentMethod.VNPAY, Instant.now(), List.of("Laptop × 1"))));
        assertDoesNotThrow(() -> mailService.onPaymentConfirmed(new OrderPaymentConfirmedEvent(
                "k@qubix.vn", "Minh", "QBX-1", 10_000_000L, PaymentMethod.VNPAY, "GD #123")));
        assertDoesNotThrow(() -> mailService.onOrderCancelled(new OrderCancelledEvent(
                "k@qubix.vn", "Minh", "QBX-1", 10_000_000L, "Khách đổi ý", true)));
    }
}
