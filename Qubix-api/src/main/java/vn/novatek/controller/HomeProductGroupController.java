package vn.novatek.controller;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.dto.HomeProductGroupDto.PublicGroup;
import vn.novatek.service.HomeProductGroupService;

@RestController
@RequestMapping("/api/home-product-groups")
@RequiredArgsConstructor
public class HomeProductGroupController {
    private final HomeProductGroupService groups;

    @GetMapping
    public List<PublicGroup> list() {
        return groups.publicGroups();
    }
}
