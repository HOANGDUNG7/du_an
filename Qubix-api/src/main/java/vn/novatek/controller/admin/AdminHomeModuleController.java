package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.novatek.dto.HomeModuleDto.Item;
import vn.novatek.dto.HomeModuleDto.SaveRequest;
import vn.novatek.service.HomeModuleService;

@RestController
@RequestMapping("/api/admin/home-modules")
@RequiredArgsConstructor
public class AdminHomeModuleController {
    private final HomeModuleService modules;

    @GetMapping
    public List<Item> list() {
        return modules.adminList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Item create(@Valid @RequestBody SaveRequest request) {
        return modules.create(request);
    }

    @PutMapping("/{id}")
    public Item update(@PathVariable Long id, @Valid @RequestBody SaveRequest request) {
        return modules.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        modules.delete(id);
    }
}
