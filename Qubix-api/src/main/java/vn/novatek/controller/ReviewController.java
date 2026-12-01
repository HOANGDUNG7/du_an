package vn.novatek.controller;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.dto.ReviewDto.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.FileStorageService;
import vn.novatek.service.ReviewService;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ReviewController {
    private final ReviewService reviews;
    private final FileStorageService files;

    @GetMapping("/products/{slug}/reviews")
    public ProductReviewsResponse productReviews(@PathVariable String slug,
                                                 @RequestParam(required = false) Integer rating,
                                                 @RequestParam(defaultValue = "false") boolean hasComment,
                                                 @RequestParam(defaultValue = "false") boolean hasImages,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "5") int size) {
        return reviews.productReviews(slug, rating, hasComment, hasImages, page, size);
    }

    @PostMapping("/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewItemDto create(@AuthenticationPrincipal AuthUser user,
                                @Valid @RequestBody CreateReviewRequest req) {
        return reviews.create(user, req);
    }

    @PostMapping(value = "/reviews/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public UploadedImageResponse uploadImage(@AuthenticationPrincipal AuthUser user,
                                             @RequestPart("file") MultipartFile file) {
        reviews.ensureCanUploadImage(user);
        return new UploadedImageResponse(files.saveImage(file));
    }

    @GetMapping("/me/reviews")
    public List<ReviewItemDto> myReviews(@AuthenticationPrincipal AuthUser user) {
        return reviews.myReviews(user);
    }

    @GetMapping("/me/reviews/pending")
    public List<PendingReviewItemDto> pendingReviews(@AuthenticationPrincipal AuthUser user,
                                                     @RequestParam(required = false) String productSlug) {
        return reviews.pendingReviews(user, productSlug);
    }
}
