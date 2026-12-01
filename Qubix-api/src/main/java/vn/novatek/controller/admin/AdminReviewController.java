package vn.novatek.controller.admin;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.novatek.common.PageResponse;
import vn.novatek.dto.ReviewDto.ReviewItemDto;
import vn.novatek.service.FileStorageService;
import vn.novatek.service.ReviewService;

@RestController
@RequestMapping("/api/admin/reviews")
@RequiredArgsConstructor
public class AdminReviewController {
    private final ReviewService reviews;
    private final FileStorageService files;

    @GetMapping
    public PageResponse<ReviewItemDto> list(@RequestParam(required = false) String q,
                                            @RequestParam(required = false) Integer rating,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "12") int size) {
        return reviews.adminList(q, rating, page, size);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        List<String> images = reviews.adminDelete(id);
        images.forEach(files::delete);
    }
}
