package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.dto.HomeContentDto.Item;
import vn.novatek.dto.HomeContentDto.Request;
import vn.novatek.service.FileStorageService;
import vn.novatek.service.HomeContentService;

@RestController
@RequestMapping("/api/admin/home-content")
@RequiredArgsConstructor
public class AdminHomeContentController {
    private final HomeContentService homeContent;
    private final FileStorageService files;

    @GetMapping
    public List<Item> list() {
        return homeContent.adminItems();
    }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public Item create(@Valid @RequestBody Request request) {
        return homeContent.create(request);
    }

    @PutMapping("/items/{id}")
    public Item update(@PathVariable Long id, @Valid @RequestBody Request request) {
        String oldImage = homeContent.imageUrl(id);
        Item updated = homeContent.update(id, request);
        if (!java.util.Objects.equals(oldImage, updated.imageUrl())) files.delete(oldImage);
        return updated;
    }

    @DeleteMapping("/items/{id}")
    public void delete(@PathVariable Long id) {
        files.delete(homeContent.delete(id));
    }

    @PostMapping(value = "/items/{id}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Item uploadImage(@PathVariable Long id, @RequestPart("file") MultipartFile file) {
        homeContent.imageUrl(id);
        String imageUrl = files.saveImage(file);
        files.delete(homeContent.replaceImage(id, imageUrl));
        return homeContent.adminItems().stream().filter(item -> item.id().equals(id)).findFirst().orElseThrow();
    }
}
