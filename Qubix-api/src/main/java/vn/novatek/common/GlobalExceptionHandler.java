package vn.novatek.common;

import jakarta.validation.ConstraintViolationException;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Mọi lỗi trả JSON { message, code, errors?, items? }. Lỗi do người dùng gây ra được bắt riêng
 * để không biến thành 500; handler Exception cuối cùng không lộ chi tiết kỹ thuật.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    private ResponseEntity<ErrorBody> body(HttpStatus s, String message, String code) {
        return ResponseEntity.status(s).body(ErrorBody.of(message, code));
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ErrorBody> api(ApiException ex) {
        return ResponseEntity.status(ex.getStatus())
                .body(new ErrorBody(ex.getMessage(), ex.getCode(), ex.getErrors(), ex.getItems()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorBody> invalid(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(e -> errors.putIfAbsent(e.getField(), e.getDefaultMessage()));
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(new ErrorBody("Vui lòng kiểm tra lại thông tin.", "VALIDATION_ERROR", errors, null));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorBody> constraint(ConstraintViolationException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getConstraintViolations().forEach(v -> {
            String path = v.getPropertyPath().toString();
            errors.putIfAbsent(path.substring(path.lastIndexOf('.') + 1), v.getMessage());
        });
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(new ErrorBody("Vui lòng kiểm tra lại thông tin.", "VALIDATION_ERROR", errors, null));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class, MissingServletRequestPartException.class})
    public ResponseEntity<ErrorBody> badRequest(Exception ex) {
        return body(HttpStatus.BAD_REQUEST, "Dữ liệu gửi lên chưa hợp lệ.", "BAD_REQUEST");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorBody> noResource(NoResourceFoundException ex) {
        return body(HttpStatus.NOT_FOUND, "Không tìm thấy dữ liệu yêu cầu.", "NOT_FOUND");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorBody> method(HttpRequestMethodNotSupportedException ex) {
        return body(HttpStatus.METHOD_NOT_ALLOWED, "Phương thức không được hỗ trợ.", "METHOD_NOT_ALLOWED");
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorBody> tooLarge(MaxUploadSizeExceededException ex) {
        return body(HttpStatus.PAYLOAD_TOO_LARGE, "Mỗi ảnh tối đa 20 MB.", "PAYLOAD_TOO_LARGE");
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorBody> denied(AccessDeniedException ex) {
        return body(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện thao tác này.", "FORBIDDEN");
    }

    /** Lớp bảo vệ cuối: UNIQUE hoặc khóa ngoại bị vi phạm mà service chưa chặn trước. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorBody> integrity(DataIntegrityViolationException ex) {
        log.warn("Vi phạm ràng buộc dữ liệu", ex);
        return body(HttpStatus.CONFLICT, "Dữ liệu bị trùng hoặc đang được sử dụng.", "DUPLICATE");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorBody> other(Exception ex) {
        log.error("Lỗi không mong đợi", ex);
        return body(HttpStatus.INTERNAL_SERVER_ERROR, "Máy chủ đang gặp lỗi. Vui lòng thử lại sau.", "INTERNAL_ERROR");
    }
}
