package vn.novatek.common;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** Cùng hình dạng với Page của Spring Data như hợp đồng API (page bắt đầu từ 0). */
public record PageResponse<T>(List<T> content, long totalElements, int totalPages, int number, int size) {

    public static <S, T> PageResponse<T> of(Page<S> page, Function<S, T> mapper) {
        return new PageResponse<>(page.getContent().stream().map(mapper).toList(),
                page.getTotalElements(), page.getTotalPages(), page.getNumber(), page.getSize());
    }

    public static <T> PageResponse<T> of(List<T> content, long total, int page, int size) {
        int pages = size <= 0 ? 0 : (int) Math.ceil((double) total / size);
        return new PageResponse<>(content, total, pages, page, size);
    }
}
