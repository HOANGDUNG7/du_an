package vn.novatek.web;

import jakarta.persistence.EntityNotFoundException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Chuẩn hóa lỗi theo đúng dạng frontend đọc được (docs/API_CONTRACT.md mục 1):
 *   { "message": "...", "errors": { "email": "..." } }   hoặc kèm "items" khi hết hàng.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    /** Ném từ service đặt hàng khi không đủ tồn kho. */
    public static class StockException extends RuntimeException {
        public record Item(long variantId, String reason, int available) {}
        private final List<Item> items;
        public StockException(List<Item> items) {
            super("Một số sản phẩm không còn đủ hàng.");
            this.items = items;
        }
        public List<Item> items() { return items; }
    }

    /** Ném khi vi phạm quy tắc nghiệp vụ, ví dụ hủy đơn đã được xác nhận. */
    public static class ConflictException extends RuntimeException {
        public ConflictException(String message) { super(message); }
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> validation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(e -> errors.putIfAbsent(e.getField(), e.getDefaultMessage()));
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(Map.of("message", "Vui lòng kiểm tra lại thông tin.", "errors", errors));
    }

    @ExceptionHandler(StockException.class)
    public ResponseEntity<Map<String, Object>> stock(StockException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", ex.getMessage(), "items", ex.items()));
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<Map<String, Object>> conflict(ConflictException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<Map<String, Object>> notFound(EntityNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Không tìm thấy dữ liệu yêu cầu."));
    }
}
