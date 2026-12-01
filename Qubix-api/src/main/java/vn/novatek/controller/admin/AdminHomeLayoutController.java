package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.dto.HomeLayoutDto.Module;
import vn.novatek.dto.HomeLayoutDto.UpdateRequest;
import vn.novatek.service.HomeLayoutService;

@RestController
@RequestMapping("/api/admin/home-layout")
@RequiredArgsConstructor
public class AdminHomeLayoutController {
    private final HomeLayoutService homeLayout;

    @GetMapping
    public List<Module> list() {
        return homeLayout.adminModules();
    }

    @PutMapping
    public List<Module> update(@Valid @RequestBody UpdateRequest request) {
        return homeLayout.update(request);
    }
}
