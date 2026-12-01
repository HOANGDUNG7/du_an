package vn.novatek.controller;

import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.dto.AccountDto.AddressDto;
import vn.novatek.dto.AccountDto.AddressRequest;
import vn.novatek.security.AuthUser;
import vn.novatek.service.AddressService;

@RestController
@RequestMapping({"/api/addresses", "/api/me/addresses"})
@RequiredArgsConstructor
public class AddressController {
    private final AddressService addresses;

    @GetMapping
    public List<AddressDto> list(@AuthenticationPrincipal AuthUser u) {
        return addresses.list(u.id());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AddressDto create(@AuthenticationPrincipal AuthUser u, @Valid @RequestBody AddressRequest r) {
        return addresses.create(u.id(), r);
    }

    @PutMapping("/{id}")
    public AddressDto update(@AuthenticationPrincipal AuthUser u,
                             @PathVariable Long id,
                             @Valid @RequestBody AddressRequest r) {
        return addresses.update(u.id(), id, r);
    }

    @PatchMapping("/{id}/default")
    public AddressDto setDefault(@AuthenticationPrincipal AuthUser u, @PathVariable Long id) {
        return addresses.setDefault(u.id(), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthUser u, @PathVariable Long id) {
        addresses.delete(u.id(), id);
    }
}
