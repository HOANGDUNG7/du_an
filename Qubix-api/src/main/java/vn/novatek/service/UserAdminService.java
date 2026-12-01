package vn.novatek.service;

import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.common.PageResponse;
import vn.novatek.common.Texts;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AdminDto.*;
import vn.novatek.entity.Order;
import vn.novatek.entity.User;
import vn.novatek.enums.Role;
import vn.novatek.mapper.AddressMapper;
import vn.novatek.mapper.UserMapper;
import vn.novatek.repository.AddressRepository;
import vn.novatek.repository.OrderRepository;
import vn.novatek.repository.UserRepository;
import vn.novatek.security.AuthUser;

@Service
@RequiredArgsConstructor
public class UserAdminService {
    private final UserRepository users;
    private final AddressRepository addresses;
    private final OrderRepository orders;
    private final OrderService orderService;
    private final PasswordEncoder encoder;
    private final UserMapper mapper;
    private final AddressMapper addressMapper;
    private final AppProperties props;

    @Transactional(readOnly = true)
    public PageResponse<AdminUserItem> list(String q, String role, String status, int page, int size) {
        Role r = null;
        if (role != null && !role.isBlank()) {
            try {
                r = Role.valueOf(role.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw ApiException.badRequest("Vai trò không hợp lệ.");
            }
        }
        Boolean locked = status == null || status.isBlank() ? null : "LOCKED".equalsIgnoreCase(status);
        return PageResponse.of(users.search(Texts.likeContains(q), r, locked, Instant.now(),
                Texts.page(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"))), mapper::toAdminItem);
    }

    @Transactional(readOnly = true)
    public AdminUserDetail detail(Long id) {
        User u = users.findById(id).orElseThrow(ApiException::notFound);
        List<Order> os = orders.findByUserId(id, PageRequest.of(0, 50, Sort.by(Sort.Direction.DESC, "createdAt"))).getContent();
        return new AdminUserDetail(mapper.toAdminItem(u),
                addresses.findByUserIdOrderByDefaultAddressDescIdAsc(id).stream().map(addressMapper::toDto).toList(),
                orderService.toAdminItems(os));
    }

    @Transactional
    public AdminUserItem lock(Long targetId, AuthUser actor) {
        List<User> activeAdmins = users.lockActiveAdmins();
        User t = users.findById(targetId).orElseThrow(ApiException::notFound);
        if (t.admin() && !t.isLocked()) {
            if (t.getId().equals(actor.id())) {
                throw ApiException.conflict("CANNOT_LOCK_SELF", "Bạn không thể tự khóa chính mình.");
            }
            if (activeAdmins.size() <= 1) {
                throw ApiException.conflict("LAST_ADMIN", "Hệ thống phải còn ít nhất một ADMIN đang hoạt động.");
            }
        }
        t.setLocked(true);
        t.bumpTokenVersion();
        return mapper.toAdminItem(t);
    }

    @Transactional
    public AdminUserItem unlock(Long targetId) {
        User t = users.findById(targetId).orElseThrow(ApiException::notFound);
        t.setLocked(false);
        t.setFailedAttempts(0);
        t.setLockedUntil(null);
        return mapper.toAdminItem(t);
    }

    @Transactional
    public AdminUserItem changeRole(Long targetId, Role newRole, AuthUser actor) {
        List<User> activeAdmins = users.lockActiveAdmins();
        User t = users.findById(targetId).orElseThrow(ApiException::notFound);
        if (t.getRole() == newRole) {
            return mapper.toAdminItem(t);
        }
        if (t.admin() && newRole != Role.ADMIN) {
            if (t.getId().equals(actor.id())) {
                throw ApiException.conflict("CANNOT_DEMOTE_SELF", "Bạn không thể tự hạ quyền quản trị của chính mình.");
            }
            if (!t.isLocked() && activeAdmins.size() <= 1) {
                throw ApiException.conflict("LAST_ADMIN", "Hệ thống phải còn ít nhất một ADMIN đang hoạt động.");
            }
        }
        t.setRole(newRole);
        t.bumpTokenVersion();
        return mapper.toAdminItem(t);
    }

    @Transactional
    public AdminUserItem createAdmin(CreateAdminRequest r) {
        String email = r.email().trim().toLowerCase();
        if (users.existsByEmail(email)) throw ApiException.invalid("email", "Email đã được sử dụng.");
        if (r.temporaryPassword().length() < props.passwordMinLength()) {
            throw ApiException.invalid("temporaryPassword", "Mật khẩu tạm tối thiểu " + props.passwordMinLength() + " ký tự.");
        }
        User u = new User();
        u.setEmail(email);
        u.setFullName(r.fullName().trim());
        u.setRole(Role.ADMIN);
        u.setPasswordHash(encoder.encode(r.temporaryPassword()));
        u.setMustChangePassword(true);
        return mapper.toAdminItem(users.save(u));
    }
}
