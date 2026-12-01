package vn.novatek.service;

import vn.novatek.enums.ActorType;
import vn.novatek.enums.Role;
import vn.novatek.security.AuthUser;

/** Người thực hiện một thao tác: khách, admin hoặc hệ thống (tác vụ tự động). */
public record Actor(ActorType type, Long id, String name) {

    public static final Actor SYSTEM = new Actor(ActorType.SYSTEM, null, "Hệ thống");

    public static Actor of(AuthUser u) {
        return new Actor(u.role() == Role.ADMIN ? ActorType.ADMIN : ActorType.CUSTOMER, u.id(), u.fullName());
    }

    public boolean isAdmin() { return type == ActorType.ADMIN; }

    public boolean isCustomer() { return type == ActorType.CUSTOMER; }
}
