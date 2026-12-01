package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.novatek.common.PageResponse;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.security.AuthUser;
import vn.novatek.service.UserAdminService;

@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {
    private final UserAdminService users;

    /** role: ADMIN | CUSTOMER; status: LOCKED | ACTIVE. */
    @GetMapping
    public PageResponse<AdminUserItem> list(@RequestParam(required = false) String q,
                                            @RequestParam(required = false) String role,
                                            @RequestParam(required = false) String status,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return users.list(q, role, status, page, size);
    }

    @GetMapping("/{id}")
    public AdminUserDetail detail(@PathVariable Long id) {
        return users.detail(id);
    }

    @PatchMapping("/{id}/lock")
    public AdminUserItem lock(@AuthenticationPrincipal AuthUser admin, @PathVariable Long id) {
        return users.lock(id, admin);
    }

    @PatchMapping("/{id}/unlock")
    public AdminUserItem unlock(@PathVariable Long id) {
        return users.unlock(id);
    }

    @PatchMapping("/{id}/role")
    public AdminUserItem changeRole(@AuthenticationPrincipal AuthUser admin,
                                    @PathVariable Long id,
                                    @Valid @RequestBody UpdateRoleRequest r) {
        return users.changeRole(id, r.role(), admin);
    }

    @PostMapping("/admins")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminUserItem createAdmin(@Valid @RequestBody CreateAdminRequest r) {
        return users.createAdmin(r);
    }
}
