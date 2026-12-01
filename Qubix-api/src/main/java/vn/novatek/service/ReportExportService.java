package vn.novatek.service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.novatek.common.ApiException;
import vn.novatek.dto.AdminDto.*;

/** Xuất báo cáo thống kê sang tệp Excel (.xlsx) bằng Apache POI. */
@Service
@RequiredArgsConstructor
public class ReportExportService {

    private final ReportService reports;

    public byte[] export(String type, LocalDate from, LocalDate to, Long categoryId, Long brandId,
                         String paymentMethod, String status, String group, String state) {
        String key = type == null ? "revenue" : type.trim().toLowerCase();
        return switch (key) {
            case "revenue" -> exportRevenue(from, to, categoryId, paymentMethod, group);
            case "orders" -> exportOrders(from, to, status, paymentMethod);
            case "products" -> exportProducts(from, to, categoryId, brandId);
            case "inventory" -> exportInventory(categoryId, brandId, state);
            default -> throw ApiException.badRequest("Loại báo cáo xuất Excel không hợp lệ.");
        };
    }

    public byte[] exportRevenue(LocalDate from, LocalDate to, Long categoryId, String method, String group) {
        List<SeriesPoint> points = reports.revenue(from, to, categoryId, method, group);
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Doanh thu");
            Styles st = Styles.of(wb);
            int r = writeTitle(sheet, st, "BÁO CÁO DOANH THU THỰC NHẬN — QUBIX",
                    "Kỳ báo cáo: " + from + " đến " + to + " (đã trừ mã giảm giá, không gồm phí ship)", 3);

            writeHeader(sheet, st, r++, "Mốc thời gian", "Số đơn hoàn thành", "Doanh thu thực nhận (VNĐ)");
            long totalRev = 0;
            long totalOrders = 0;
            for (SeriesPoint p : points) {
                Row row = sheet.createRow(r++);
                cell(row, 0, p.label(), st.text);
                numCell(row, 1, p.orders(), st.number);
                numCell(row, 2, p.value(), st.currency);
                totalOrders += p.orders();
                totalRev += p.value();
            }
            Row sum = sheet.createRow(r);
            cell(sum, 0, "TỔNG CỘNG", st.bold);
            numCell(sum, 1, totalOrders, st.boldNumber);
            numCell(sum, 2, totalRev, st.boldCurrency);

            autoSize(sheet, 3);
            return toBytes(wb);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "EXPORT_FAILED", "Không xuất được tệp Excel.", null, null);
        }
    }

    public byte[] exportOrders(LocalDate from, LocalDate to, String status, String method) {
        OrdersReport data = reports.orders(from, to, status, method);
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Đơn hàng");
            Styles st = Styles.of(wb);
            int r = writeTitle(sheet, st, "BÁO CÁO ĐƠN HÀNG — QUBIX",
                    "Kỳ báo cáo: " + from + " đến " + to, 2);

            writeHeader(sheet, st, r++, "Chỉ số tổng hợp", "Giá trị");
            Row r1 = sheet.createRow(r++);
            cell(r1, 0, "Tổng số đơn phát sinh", st.text);
            numCell(r1, 1, data.total(), st.number);
            Row r2 = sheet.createRow(r++);
            cell(r2, 0, "Số đơn đã hủy", st.text);
            numCell(r2, 1, data.cancelled(), st.number);
            Row r3 = sheet.createRow(r++);
            cell(r3, 0, "Tổng tiền đã hoàn (VNĐ)", st.text);
            numCell(r3, 1, data.refundedAmount(), st.currency);

            r++;
            writeHeader(sheet, st, r++, "Trạng thái đơn hàng", "Số lượng đơn");
            for (StatusCount sc : data.byStatus()) {
                Row row = sheet.createRow(r++);
                cell(row, 0, sc.key(), st.text);
                numCell(row, 1, sc.count(), st.number);
            }

            r++;
            writeHeader(sheet, st, r++, "Phương thức thanh toán", "Số lượng đơn");
            for (StatusCount sc : data.byMethod()) {
                Row row = sheet.createRow(r++);
                cell(row, 0, sc.key(), st.text);
                numCell(row, 1, sc.count(), st.number);
            }

            autoSize(sheet, 2);
            return toBytes(wb);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "EXPORT_FAILED", "Không xuất được tệp Excel.", null, null);
        }
    }

    public byte[] exportProducts(LocalDate from, LocalDate to, Long categoryId, Long brandId) {
        List<ProductRankRow> rows = reports.products(from, to, categoryId, brandId, 0, 100).content();
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Sản phẩm bán chạy");
            Styles st = Styles.of(wb);
            int r = writeTitle(sheet, st, "XẾP HẠNG SẢN PHẨM BÁN CHẠY — QUBIX",
                    "Kỳ báo cáo: " + from + " đến " + to, 6);

            writeHeader(sheet, st, r++, "Hạng", "Mã SKU", "Sản phẩm", "Phiên bản", "Đã bán", "Doanh thu (VNĐ)");
            for (ProductRankRow item : rows) {
                Row row = sheet.createRow(r++);
                numCell(row, 0, item.rank(), st.number);
                cell(row, 1, item.sku(), st.text);
                cell(row, 2, item.productName(), st.text);
                cell(row, 3, item.variantName(), st.text);
                numCell(row, 4, item.quantity(), st.number);
                numCell(row, 5, item.revenue(), st.currency);
            }
            autoSize(sheet, 6);
            return toBytes(wb);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "EXPORT_FAILED", "Không xuất được tệp Excel.", null, null);
        }
    }

    public byte[] exportInventory(Long categoryId, Long brandId, String state) {
        List<InventoryItem> rows = reports.inventory(categoryId, brandId, state, 0, 100).content();
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Tồn kho SKU");
            Styles st = Styles.of(wb);
            int r = writeTitle(sheet, st, "BÁO CÁO TỒN KHO SKU — QUBIX",
                    "Ngày xuất: " + LocalDate.now(), 6);

            writeHeader(sheet, st, r++, "Mã SKU", "Sản phẩm", "Phiên bản", "Tồn kho", "Ngưỡng báo", "Tình trạng");
            for (InventoryItem item : rows) {
                Row row = sheet.createRow(r++);
                cell(row, 0, item.sku(), st.text);
                cell(row, 1, item.productName(), st.text);
                cell(row, 2, item.variantName(), st.text);
                numCell(row, 3, item.stock(), st.number);
                numCell(row, 4, item.threshold(), st.number);
                cell(row, 5, item.state(), st.text);
            }
            autoSize(sheet, 6);
            return toBytes(wb);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "EXPORT_FAILED", "Không xuất được tệp Excel.", null, null);
        }
    }

    private static int writeTitle(Sheet sheet, Styles st, String title, String subtitle, int cols) {
        Row r0 = sheet.createRow(0);
        cell(r0, 0, title, st.title);
        Row r1 = sheet.createRow(1);
        cell(r1, 0, subtitle, st.sub);
        return 3;
    }

    private static void writeHeader(Sheet sheet, Styles st, int rowIdx, String... headers) {
        Row row = sheet.createRow(rowIdx);
        row.setHeightInPoints(22);
        for (int i = 0; i < headers.length; i++) {
            cell(row, i, headers[i], st.header);
        }
    }

    private static void cell(Row row, int col, String value, CellStyle style) {
        Cell c = row.createCell(col);
        c.setCellValue(value == null ? "" : value);
        c.setCellStyle(style);
    }

    private static void numCell(Row row, int col, long value, CellStyle style) {
        Cell c = row.createCell(col);
        c.setCellValue(value);
        c.setCellStyle(style);
    }

    private static void autoSize(Sheet sheet, int cols) {
        DataFormatter formatter = new DataFormatter();
        for (int i = 0; i < cols; i++) {
            try {
                sheet.autoSizeColumn(i);
                int width = sheet.getColumnWidth(i);
                sheet.setColumnWidth(i, Math.min(Math.max(width + 600, 3600), 16000));
            } catch (Throwable ignored) {
                // Fallback an toàn cho môi trường Linux/Docker headless thiếu fontconfig/AWT fonts
                int maxChars = 14;
                for (Row row : sheet) {
                    if (row.getRowNum() < 3) continue; // bỏ qua dòng tiêu đề dài ở đầu trang
                    Cell c = row.getCell(i);
                    if (c != null) {
                        maxChars = Math.max(maxChars, formatter.formatCellValue(c).length());
                    }
                }
                sheet.setColumnWidth(i, Math.min(Math.max((maxChars + 4) * 280, 4000), 16000));
            }
        }
    }

    private static byte[] toBytes(XSSFWorkbook wb) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        wb.write(out);
        return out.toByteArray();
    }

    private record Styles(CellStyle title, CellStyle sub, CellStyle header, CellStyle text, CellStyle number,
                          CellStyle currency, CellStyle bold, CellStyle boldNumber, CellStyle boldCurrency) {
        static Styles of(Workbook wb) {
            DataFormat fmt = wb.createDataFormat();

            Font titleFont = wb.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 13);
            CellStyle title = wb.createCellStyle();
            title.setFont(titleFont);

            Font subFont = wb.createFont();
            subFont.setItalic(true);
            subFont.setColor(IndexedColors.GREY_50_PERCENT.getIndex());
            CellStyle sub = wb.createCellStyle();
            sub.setFont(subFont);

            Font headFont = wb.createFont();
            headFont.setBold(true);
            headFont.setColor(IndexedColors.WHITE.getIndex());
            CellStyle header = wb.createCellStyle();
            header.setFont(headFont);
            header.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
            header.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            header.setVerticalAlignment(VerticalAlignment.CENTER);

            CellStyle text = wb.createCellStyle();
            CellStyle number = wb.createCellStyle();
            number.setDataFormat(fmt.getFormat("#,##0"));
            CellStyle currency = wb.createCellStyle();
            currency.setDataFormat(fmt.getFormat("#,##0 \"₫\""));

            Font boldFont = wb.createFont();
            boldFont.setBold(true);
            CellStyle bold = wb.createCellStyle();
            bold.setFont(boldFont);
            CellStyle boldNumber = wb.createCellStyle();
            boldNumber.setFont(boldFont);
            boldNumber.setDataFormat(fmt.getFormat("#,##0"));
            CellStyle boldCurrency = wb.createCellStyle();
            boldCurrency.setFont(boldFont);
            boldCurrency.setDataFormat(fmt.getFormat("#,##0 \"₫\""));

            return new Styles(title, sub, header, text, number, currency, bold, boldNumber, boldCurrency);
        }
    }
}
