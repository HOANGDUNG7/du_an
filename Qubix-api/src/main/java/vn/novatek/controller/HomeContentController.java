package vn.novatek.controller;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.dto.HomeContentDto.Item;
import vn.novatek.service.HomeContentService;

@RestController
@RequestMapping("/api/home-content")
@RequiredArgsConstructor
public class HomeContentController {
    private final HomeContentService homeContent;

    @GetMapping
    public List<Item> get() {
        return homeContent.publicItems();
    }
}
