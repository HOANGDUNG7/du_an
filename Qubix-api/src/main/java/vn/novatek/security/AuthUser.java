package vn.novatek.security;

import vn.novatek.entity.User;
import vn.novatek.enums.Role;

/** Principal đặt vào SecurityContext sau khi xác thực JWT. */
public record AuthUser(Long id, String email, String fullName, Role role) {
    public static AuthUser of(User u) {
        return new AuthUser(u.getId(), u.getEmail(), u.getFullName(), u.getRole());
    }
}
