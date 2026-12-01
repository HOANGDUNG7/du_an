package vn.novatek.common;

import java.util.List;
import java.util.Map;
import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Lỗi nghiệp vụ có mã HTTP; message là tiếng Việt, hiển thị thẳng cho người dùng. */
@Getter
public class ApiException extends RuntimeException {

    public record StockProblem(long variantId, String reason, int available) {}

    private final HttpStatus status;
    private final String code;
    private final Map<String, String> errors;
    private final transient Object items;

    public ApiException(HttpStatus status, String code, String message, Map<String, String> errors, Object items) {
        super(message);
        this.status = status;
        this.code = code;
        this.errors = errors;
        this.items = items;
    }

    public static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message, null, null);
    }

    public static ApiException unauthorized(String message) {
        return new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", message, null, null);
    }

    public static ApiException forbidden(String code, String message) {
        return new ApiException(HttpStatus.FORBIDDEN, code, message, null, null);
    }

    public static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy dữ liệu yêu cầu.", null, null);
    }

    public static ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message, null, null);
    }

    /** Lỗi theo từng ô nhập: frontend gắn thông báo dưới đúng trường. */
    public static ApiException invalid(String field, String message) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION_ERROR",
                "Vui lòng kiểm tra lại thông tin.", Map.of(field, message), null);
    }

    public static ApiException invalid(String message) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION_ERROR", message, null, null);
    }

    public static ApiException stock(List<StockProblem> problems) {
        return new ApiException(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK",
                "Một số sản phẩm không còn đủ hàng.", null, problems);
    }
}
