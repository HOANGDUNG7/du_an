package vn.novatek.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.dto.AccountDto.ChangePasswordRequest;
import vn.novatek.dto.AccountDto.UpdateProfileRequest;
import vn.novatek.dto.AuthDto.AuthResponse;
import vn.novatek.dto.AuthDto.UserDto;
import vn.novatek.security.AuthUser;
import vn.novatek.service.AccountService;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
public class MeController {
    private final AccountService account;

    @GetMapping
    public UserDto me(@AuthenticationPrincipal AuthUser u) {
        return account.me(u.id());
    }

    @PutMapping
    public UserDto update(@AuthenticationPrincipal AuthUser u, @Valid @RequestBody UpdateProfileRequest r) {
        return account.updateProfile(u.id(), r);
    }

    @PostMapping("/password")
    public AuthResponse changePassword(@AuthenticationPrincipal AuthUser u, @Valid @RequestBody ChangePasswordRequest r) {
        return account.changePassword(u.id(), r);
    }
}
