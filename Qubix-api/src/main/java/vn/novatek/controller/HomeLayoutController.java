package vn.novatek.controller;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.dto.HomeLayoutDto.Module;
import vn.novatek.service.HomeLayoutService;

@RestController
@RequestMapping("/api/home-layout")
@RequiredArgsConstructor
public class HomeLayoutController {
    private final HomeLayoutService homeLayout;

    @GetMapping
    public List<Module> list() {
        return homeLayout.publicModules();
    }
}
