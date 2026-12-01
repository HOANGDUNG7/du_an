package vn.novatek.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorBody(String message, String code, Map<String, String> errors, Object items) {
    public static ErrorBody of(String message, String code) {
        return new ErrorBody(message, code, null, null);
    }
}
