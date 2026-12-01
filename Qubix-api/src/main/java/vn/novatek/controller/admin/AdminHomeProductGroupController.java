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
import vn.novatek.dto.HomeProductGroupDto.AdminGroup;
import vn.novatek.dto.HomeProductGroupDto.SaveRequest;
import vn.novatek.service.HomeProductGroupService;

@RestController
@RequestMapping("/api/admin/home-product-groups")
@RequiredArgsConstructor
public class AdminHomeProductGroupController {
    private final HomeProductGroupService groups;

    @GetMapping
    public List<AdminGroup> list() {
        return groups.adminGroups();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AdminGroup create(@Valid @RequestBody SaveRequest request) {
        return groups.create(request);
    }

    @PutMapping("/{id}")
    public AdminGroup update(@PathVariable Long id, @Valid @RequestBody SaveRequest request) {
        return groups.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        groups.delete(id);
    }
}
