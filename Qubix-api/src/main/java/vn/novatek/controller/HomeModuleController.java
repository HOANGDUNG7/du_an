package vn.novatek.controller;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.dto.HomeModuleDto.Item;
import vn.novatek.service.HomeModuleService;

@RestController
@RequestMapping("/api/home-modules")
@RequiredArgsConstructor
public class HomeModuleController {
    private final HomeModuleService modules;

    @GetMapping
    public List<Item> list() {
        return modules.publicList();
    }
}
